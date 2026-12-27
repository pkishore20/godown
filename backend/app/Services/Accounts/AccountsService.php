<?php

namespace App\Services\Accounts;

use App\Models\Document;
use App\Models\Expense;
use App\Models\Item;
use App\Models\Party;
use App\Models\Payment;
use App\Support\Tenant;
use Illuminate\Support\Facades\DB;

class AccountsService
{
    public function __construct(private Tenant $tenant) {}

    private function sum(array $types, string $from, string $to, string $expr = 'taxable'): float
    {
        return (float) Document::whereIn('type', $types)->whereNotIn('status', ['cancelled', 'pending_approval'])
            ->whereBetween('date', [$from, $to])->sum(DB::raw($expr));
    }

    public function overview(string $from, string $to): array
    {
        $sales = $this->sum(['invoice'], $from, $to) - $this->sum(['credit_note'], $from, $to);
        $purchases = $this->sum(['bill'], $from, $to) - $this->sum(['debit_note'], $from, $to);
        $cogs = (float) DB::table('document_lines as l')->join('documents as d', 'd.id', '=', 'l.document_id')
            ->leftJoin('document_lines as s', 's.id', '=', 'l.source_line_id')
            ->where('d.company_id', $this->tenant->id())->whereIn('d.type', ['invoice', 'credit_note'])->where('d.status', '!=', 'cancelled')
            ->whereBetween('d.date', [$from, $to])
            // Invoices raised from a challan carry no cost of their own; use the challan line's.
            ->sum(DB::raw("(case when d.type = 'credit_note' then -1 else 1 end) * l.qty * l.unit_factor * coalesce(nullif(l.unit_cost,0), s.unit_cost, 0)"));
        $expenses = (float) Expense::whereBetween('date', [$from, $to])->sum('amount');

        return [
            'from' => $from, 'to' => $to,
            'sales' => round($sales, 2), 'purchases' => round($purchases, 2), 'cost_of_goods' => round($cogs, 2),
            'gross_profit' => round($sales - $cogs, 2), 'expenses' => round($expenses, 2), 'net_profit' => round($sales - $cogs - $expenses, 2),
            'receivable' => $this->due('customer'), 'payable' => $this->due('supplier'),
            'collected' => (float) Payment::where('direction', 'in')->where('status', 'posted')->whereBetween('date', [$from, $to])->sum('amount'),
            'paid_out' => (float) Payment::where('direction', 'out')->where('status', 'posted')->whereBetween('date', [$from, $to])->sum('amount'),
        ];
    }

    public function due(string $partyType): float
    {
        $parties = (float) Party::where('type', $partyType)->selectRaw('coalesce(sum('.Party::DUE_SQL.'), 0) as due')->value('due');

        return round($parties, 2);
    }

    public function valuation(): array
    {
        $rows = Item::where('is_kit', false)->select('items.*')
            ->selectRaw('(select coalesce(sum(qty),0) from stock_balances b where b.item_id = items.id) as on_hand')
            ->orderBy('name')->get()
            ->map(fn ($i) => ['item_id' => $i->id, 'sku' => $i->sku, 'name' => $i->name, 'category' => $i->category, 'on_hand' => (float) $i->on_hand,
                'avg_cost' => round($i->avg_cost, 2), 'value' => round($i->on_hand * $i->avg_cost, 2), 'retail_value' => round($i->on_hand * $i->sale_price, 2)])
            ->filter(fn ($r) => $r['on_hand'] != 0)->values();

        return ['rows' => $rows, 'total_value' => round($rows->sum('value'), 2), 'total_retail' => round($rows->sum('retail_value'), 2)];
    }

    public function gst(string $from, string $to): array
    {
        $docs = fn (array $types) => Document::with('party:id,name,gstin', 'lines.item:id,hsn')->whereIn('type', $types)
            ->whereNotIn('status', ['cancelled', 'pending_approval'])->whereBetween('date', [$from, $to])->orderBy('date')->get();
        $total = fn ($c) => collect(['taxable', 'cgst', 'sgst', 'igst'])->mapWithKeys(fn ($k) => [$k => round($c->sum($k), 2)])->all();

        $sales = $docs(['invoice']);
        $returns = $docs(['credit_note']);
        $inward = $docs(['bill']);
        $inwardReturns = $docs(['debit_note']);
        $hsn = $sales->flatMap->lines->groupBy(fn ($l) => ($l->item?->hsn ?: '-').'|'.$l->tax_rate)->map(fn ($g, $k) => [
            'hsn' => explode('|', $k)[0], 'tax_rate' => (float) explode('|', $k)[1], 'qty' => round($g->sum('qty'), 3),
            'taxable' => round($g->sum('taxable'), 2), 'tax' => round($g->sum('tax_amount'), 2),
        ])->values();

        $out = $total($sales);
        foreach ($total($returns) as $k => $v) {
            $out[$k] = round($out[$k] - $v, 2);
        }
        $itc = $total($inward);
        foreach ($total($inwardReturns) as $k => $v) {
            $itc[$k] = round($itc[$k] - $v, 2);
        }
        $row = fn ($d) => ['number' => $d->number, 'date' => $d->date->toDateString(), 'party' => $d->party->name ?? 'Walk-in', 'gstin' => $d->party?->gstin,
            'taxable' => $d->taxable, 'cgst' => $d->cgst, 'sgst' => $d->sgst, 'igst' => $d->igst, 'total' => $d->total];
        [$b2b, $b2c] = $sales->partition(fn ($d) => filled($d->party?->gstin));

        return [
            'gstr1' => ['b2b' => $b2b->map($row)->values(), 'b2c' => $total($b2c), 'credit_notes' => $returns->map($row)->values(), 'hsn' => $hsn],
            'gstr3b' => [
                'outward' => $out, 'itc' => $itc,
                'payable' => collect(['cgst', 'sgst', 'igst'])->mapWithKeys(fn ($k) => [$k => round(max(0, $out[$k] - $itc[$k]), 2)])->all(),
            ],
        ];
    }

    public function tallyXml(string $from, string $to): string
    {
        $map = ['invoice' => ['Sales', 'Sales'], 'bill' => ['Purchase', 'Purchase'], 'credit_note' => ['Credit Note', 'Sales'], 'debit_note' => ['Debit Note', 'Purchase']];
        $xml = new \XMLWriter;
        $xml->openMemory();
        $xml->setIndent(true);
        $xml->startDocument('1.0', 'UTF-8');
        $xml->startElement('ENVELOPE');
        $xml->startElement('HEADER');
        $xml->writeElement('TALLYREQUEST', 'Import Data');
        $xml->endElement();
        $xml->startElement('BODY');
        $xml->startElement('IMPORTDATA');
        $xml->startElement('REQUESTDATA');
        Document::with('party')->whereIn('type', array_keys($map))->whereNotIn('status', ['cancelled', 'pending_approval'])
            ->whereBetween('date', [$from, $to])->orderBy('date')->orderBy('id')->each(function (Document $d) use ($xml, $map) {
                [$voucher, $ledger] = $map[$d->type->value];
                // Tally convention: debit entries are negative and "deemed positive".
                $partyIsDebit = in_array($d->type->value, ['invoice', 'debit_note'], true);
                $party = $d->party->name ?? 'Cash';
                $entries = [[$party, $d->total, $partyIsDebit], [$ledger, $d->taxable, ! $partyIsDebit]];
                foreach (['cgst' => 'CGST', 'sgst' => 'SGST', 'igst' => 'IGST', 'shipping' => 'Shipping Charges', 'round_off' => 'Round Off'] as $k => $name) {
                    if ($d->$k != 0) {
                        $entries[] = [$name, $d->$k, ! $partyIsDebit];
                    }
                }
                $xml->startElement('TALLYMESSAGE');
                $xml->startElement('VOUCHER');
                $xml->writeAttribute('VCHTYPE', $voucher);
                $xml->writeAttribute('ACTION', 'Create');
                $xml->writeElement('DATE', $d->date->format('Ymd'));
                $xml->writeElement('VOUCHERTYPENAME', $voucher);
                $xml->writeElement('VOUCHERNUMBER', $d->number);
                $xml->writeElement('PARTYLEDGERNAME', $party);
                foreach ($entries as [$name, $amount, $debit]) {
                    $xml->startElement('ALLLEDGERENTRIES.LIST');
                    $xml->writeElement('LEDGERNAME', $name);
                    $xml->writeElement('ISDEEMEDPOSITIVE', $debit ? 'Yes' : 'No');
                    $xml->writeElement('AMOUNT', number_format($debit ? -$amount : $amount, 2, '.', ''));
                    $xml->endElement();
                }
                $xml->endElement();
                $xml->endElement();
            });
        $xml->endElement();
        $xml->endElement();
        $xml->endElement();
        $xml->endElement();

        return $xml->outputMemory();
    }
}
