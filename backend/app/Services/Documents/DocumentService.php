<?php

namespace App\Services\Documents;

use App\Enums\DocType;
use App\Exceptions\RuleViolationException;
use App\Models\Batch;
use App\Models\Company;
use App\Models\Document;
use App\Models\DocumentLine;
use App\Models\Item;
use App\Models\Party;
use App\Models\Payment;
use App\Models\Warehouse;
use App\Services\AuditService;
use App\Services\NumberingService;
use App\Services\Payments\PaymentService;
use App\Services\Stock\StockLedgerService;
use App\Support\Tenant;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class DocumentService
{
    public function __construct(
        private Tenant $tenant,
        private StockLedgerService $ledger,
        private TaxCalculatorService $tax,
        private NumberingService $numbering,
        private AuditService $audit,
        private PaymentService $payments,
    ) {}

    public function create(DocType $type, array $data): Document
    {
        return DB::transaction(function () use ($type, $data) {
            $company = Company::findOrFail($this->tenant->id());
            $warehouse = Warehouse::findOrFail($data['warehouse_id']);
            $party = isset($data['party_id']) ? Party::findOrFail($data['party_id']) : null;
            $source = $this->resolveSource($type, $data['source_id'] ?? null);

            if ($party && $party->type !== $type->partyType()) {
                throw new RuleViolationException("Choose a {$type->partyType()} for this document.");
            }
            $walkInReturn = $type === DocType::CreditNote && $source && ! $source->party_id;
            if (! $party && $type !== DocType::Invoice && ! $walkInReturn) {
                throw new RuleViolationException('A '.$type->partyType().' is required.');
            }
            if ($source && $source->party_id !== $party?->id) {
                throw new RuleViolationException('The party must match the source document.');
            }

            // A return with no original to check it against is open-ended credit: approvers only.
            if (! $source && in_array($type, [DocType::CreditNote, DocType::DebitNote], true) && ! auth()->user()?->allows('approve')) {
                throw new RuleViolationException('Raise the return from its original '.($type === DocType::CreditNote ? 'invoice' : 'bill').', or ask a manager.');
            }

            $date = Carbon::parse($data['date'] ?? now())->startOfDay();
            $place = $data['place_of_supply'] ?? $party->state_code ?? $company->state_code;
            $direction = $type->stockDirection($source?->type);

            $prepared = [];
            $claimed = [];
            foreach ($data['lines'] as $input) {
                $prepared[] = $this->prepareLine($type, $source, $input, $party, $claimed);
            }
            $this->checkDiscount($type, $source, $company, $prepared);

            $shipping = (float) ($data['shipping'] ?? 0);
            $this->checkReturnedShipping($type, $source, $shipping);
            $totals = $this->tax->totals($prepared, $place !== $company->state_code, (bool) $company->setting('round_totals'),
                $shipping, isset($data['round_off']) ? (float) $data['round_off'] : null);
            $this->checkPurchaseLimit($type, $source, $company, $totals['total']);
            $status = $this->needsApproval($type, $company, $totals['total'], $prepared) ? 'pending_approval' : $type->initialStatus();

            $doc = Document::create($totals + [
                'type' => $type,
                'number' => $this->numbering->next($type->value, $type->prefix(), $date),
                'status' => $status,
                'date' => $date,
                'due_date' => $data['due_date'] ?? ($type->isPayable() ? $date->copy()->addDays($party->payment_terms_days ?? 0) : null),
                'branch_id' => $warehouse->branch_id,
                'warehouse_id' => $warehouse->id,
                'party_id' => $party?->id,
                'source_id' => $source?->id,
                'party_ref' => $data['party_ref'] ?? null,
                'place_of_supply' => $place,
                'notes' => $data['notes'] ?? null,
                'meta' => $data['meta'] ?? null,
                'created_by' => auth()->id(),
            ]);

            foreach ($prepared as $line) {
                unset($line['gross'], $line['discount']);
                $model = $doc->lines()->create($line);
                if ($model->source_line_id) {
                    DocumentLine::whereKey($model->source_line_id)->increment('fulfilled_qty', $model->qty);
                }
            }

            if ($status !== 'pending_approval') {
                $this->postStock($doc, $direction);
            }
            $this->applyCredit($doc, $source);
            $this->refreshSource($source);
            $this->settleAtCounter($doc, $party, $data['payment_method'] ?? null);
            $this->checkCreditLimit($doc, $party);
            if ($walkInReturn && ($refund = $doc->total - $doc->settled) > 0) {
                $payment = $this->payments->refundWalkIn($doc);
                $doc->update(['meta' => ($doc->meta ?? []) + ['refund_payment_id' => $payment->id]]);
            }

            $this->audit->log('created', "{$doc->number} for ".($party->name ?? 'walk-in')." of {$doc->total}", 'document', $doc->id);

            return $doc->fresh(['lines.item', 'party']);
        }, 3);
    }

    public function approve(Document $doc): Document
    {
        return DB::transaction(function () use ($doc) {
            $doc = Document::whereKey($doc->id)->lockForUpdate()->firstOrFail();
            if ($doc->status !== 'pending_approval') {
                throw new RuleViolationException('This document is not waiting for approval.');
            }
            $doc->update(['status' => $doc->type->initialStatus()]);
            $this->postStock($doc, $doc->type->stockDirection($doc->source?->type));
            $this->audit->log('approved', "{$doc->number} approved", 'document', $doc->id);

            return $doc;
        });
    }

    public function cancel(Document $doc, string $reason): Document
    {
        return DB::transaction(function () use ($doc, $reason) {
            $doc = Document::whereKey($doc->id)->lockForUpdate()->firstOrFail();
            if (in_array($doc->status, ['cancelled', 'rejected'], true)) {
                throw new RuleViolationException('Already cancelled.');
            }
            if ($doc->children()->where('status', '!=', 'cancelled')->exists()) {
                throw new RuleViolationException('Cancel the documents raised from this one first.');
            }
            if ($doc->allocations()->exists()) {
                throw new RuleViolationException('Cancel the payments recorded against this document first.');
            }

            $this->ledger->reverse('document', $doc->id);
            foreach ($doc->lines as $line) {
                if ($line->source_line_id) {
                    DocumentLine::whereKey($line->source_line_id)->decrement('fulfilled_qty', $line->qty);
                }
            }
            $this->revertCredit($doc);
            if ($refundId = $doc->meta['refund_payment_id'] ?? null) {
                $refund = Payment::findOrFail($refundId);
                if ($refund->status !== 'cancelled') {
                    $this->payments->cancel($refund);
                }
            }
            $doc->update(['status' => 'cancelled', 'meta' => ($doc->meta ?? []) + ['cancel_reason' => $reason]]);
            $this->refreshSource($doc->source);
            $this->audit->log('cancelled', "{$doc->number}: {$reason}", 'document', $doc->id);

            return $doc;
        });
    }

    /** A walk-in bill is always paid on the spot; a named customer may also pay right away. */
    private function settleAtCounter(Document $doc, ?Party $party, ?string $method): void
    {
        if ($doc->type !== DocType::Invoice || $doc->total <= 0 || (! $method && $party)) {
            return;
        }
        $this->payments->record('in', [
            'party_id' => $party?->id, 'amount' => $doc->total, 'method' => $method ?? 'cash', 'date' => $doc->date->toDateString(),
            'allocations' => [['document_id' => $doc->id, 'amount' => $doc->total]],
        ]);
    }

    private function resolveSource(DocType $type, ?int $sourceId): ?Document
    {
        if (! $sourceId) {
            return null;
        }
        // Lock so two users cannot convert the same quantities at once.
        $source = Document::whereKey($sourceId)->lockForUpdate()->firstOrFail();
        if (! in_array($source->type, $type->sources(), true)) {
            throw new RuleViolationException("A {$type->value} cannot be raised from a {$source->type->value}.");
        }
        if (in_array($source->status, ['cancelled', 'pending_approval', 'rejected'], true)) {
            throw new RuleViolationException("{$source->number} is {$source->status} and cannot be used.");
        }

        return $source;
    }

    private function prepareLine(DocType $type, ?Document $source, array $input, ?Party $party, array &$claimed): array
    {
        // Without an item the line is typed by hand: it is charged, but no stock moves.
        $item = isset($input['item_id']) ? Item::findOrFail($input['item_id']) : null;
        $name = $item->name ?? $input['description'];
        $unit = $input['unit'] ?? $item->unit ?? 'Nos';
        $factor = 1.0;
        if ($item && $unit !== $item->unit) {
            $factor = (float) ($item->units()->where('unit', $unit)->value('factor')
                ?? throw new RuleViolationException("{$name} has no unit '{$unit}'."));
        }
        $qty = round((float) $input['qty'], 3);

        $sourceLine = null;
        if ($source) {
            $sourceLine = $source->lines()->where('item_id', $item?->id)
                ->when($input['source_line_id'] ?? null, fn ($q, $id) => $q->whereKey($id))
                ->when(! $item && empty($input['source_line_id']), fn ($q) => $q->where('description', $name))->first()
                ?? throw new RuleViolationException("{$name} is not on {$source->number}.");
            if ($unit !== $sourceLine->unit) {
                throw new RuleViolationException("Use the unit of {$source->number} ({$sourceLine->unit}) for {$name}.");
            }
            $claimed[$sourceLine->id] = ($claimed[$sourceLine->id] ?? 0) + $qty;
            $open = round($sourceLine->qty - $sourceLine->fulfilled_qty, 3);
            if ($claimed[$sourceLine->id] > $open + 0.0005) {
                throw new RuleViolationException("Only {$open} {$sourceLine->unit} of {$name} left on {$source->number}.");
            }
        }

        $batchId = $input['batch_id'] ?? $sourceLine?->batch_id;
        if ($item && ! $batchId && ! empty($input['batch_no']) && $type->stockDirection($source?->type) > 0) {
            $batchId = Batch::firstOrCreate(
                ['item_id' => $item->id, 'batch_no' => $input['batch_no']],
                ['expiry_date' => $input['expiry_date'] ?? null]
            )->id;
        }
        if ($batchId && (! $item || ! Batch::whereKey($batchId)->where('item_id', $item->id)->exists())) {
            throw new RuleViolationException("That batch does not belong to {$name}.");
        }

        $price = $input['price'] ?? $sourceLine->price ?? null;
        if ($price === null) {
            $item ?? throw new RuleViolationException("Enter a rate for {$name}.");
            $price = $type->isSale()
                ? ($party?->priceList?->prices()->where('item_id', $item->id)->value('price') ?? $item->sale_price) * $factor
                : $item->purchase_price * $factor;
        }
        if (isset($input['discount'])) {
            $gross = round($qty * (float) $price, 2);
            if ((float) $input['discount'] > $gross + 0.004) {
                throw new RuleViolationException("The discount on {$name} is more than its amount.");
            }
            $discount = $gross > 0 ? round((float) $input['discount'] / $gross * 100, 6) : 0.0;
        } else {
            $discount = (float) ($input['discount_pct'] ?? $sourceLine->discount_pct ?? 0);
        }
        $rate = (float) ($input['tax_rate'] ?? $sourceLine->tax_rate ?? $item->tax_rate ?? 0);

        if ($sourceLine && in_array($type, [DocType::CreditNote, DocType::DebitNote], true)
            && (round($price * (1 - $discount / 100), 2) > round($sourceLine->price * (1 - $sourceLine->discount_pct / 100), 2) || $rate !== (float) $sourceLine->tax_rate)) {
            throw new RuleViolationException("{$name} cannot be returned for more than it was charged on {$source->number}.");
        }

        return $this->tax->line($qty, (float) $price, $discount, $rate) + [
            'item_id' => $item?->id,
            'batch_id' => $batchId,
            'source_line_id' => $sourceLine?->id,
            'description' => $input['description'] ?? $name,
            'qty' => $qty,
            'unit' => $unit,
            'unit_factor' => $factor,
            'price' => round((float) $price, 2),
            'discount_pct' => $discount,
            'tax_rate' => $rate,
        ];
    }

    /** A return cannot give back more shipping than the original charged. */
    private function checkReturnedShipping(DocType $type, ?Document $source, float $shipping): void
    {
        if (! $source || $shipping <= 0 || ! in_array($type, [DocType::CreditNote, DocType::DebitNote], true)) {
            return;
        }
        $returned = (float) $source->children()->where('type', $type)->whereNotIn('status', ['cancelled', 'rejected'])->sum('shipping');
        if ($shipping + $returned > $source->shipping + 0.001) {
            throw new RuleViolationException("{$source->number} charged {$source->shipping} for shipping; no more than that can be returned.");
        }
    }

    private function needsApproval(DocType $type, Company $company, float $total, array $lines): bool
    {
        if (auth()->user()?->allows('approve')) {
            return false;
        }
        if ($type === DocType::PurchaseOrder) {
            return $total > $company->setting('po_approval_above');
        }

        return $type === DocType::SalesOrder
            && max(array_column($lines, 'discount_pct')) > $company->setting('discount_approval_above');
    }

    /** Billing directly must not get round the discount limit that sales orders enforce. */
    private function checkDiscount(DocType $type, ?Document $source, Company $company, array $lines): void
    {
        if (! in_array($type, [DocType::Invoice, DocType::Challan], true) || auth()->user()?->allows('approve')) {
            return;
        }
        $limit = $company->setting('discount_approval_above');
        // Orders and challans already passed this check, so their discount carries through.
        $agreed = $source && in_array($source->type, [DocType::SalesOrder, DocType::Challan], true)
            ? $source->lines->pluck('discount_pct', 'id') : collect();
        foreach ($lines as $line) {
            if ($line['discount_pct'] > max($limit, $agreed[$line['source_line_id']] ?? 0)) {
                throw new RuleViolationException("Discounts above {$limit}% need a sales order approved by a manager.");
            }
        }
    }

    /** Receiving or billing directly must not get round the limit that purchase orders enforce. */
    private function checkPurchaseLimit(DocType $type, ?Document $source, Company $company, float $total): void
    {
        if (! in_array($type, [DocType::GoodsReceipt, DocType::Bill], true) || auth()->user()?->allows('approve')) {
            return;
        }
        $limit = $company->setting('po_approval_above');
        // An order or receipt it is raised from has already passed this check.
        if ($total > max($limit, $source->total ?? 0) + 0.01) {
            throw new RuleViolationException("Purchases above {$limit} need a purchase order approved by a manager.");
        }
    }

    private function postStock(Document $doc, int $direction): void
    {
        if ($direction === 0) {
            return;
        }
        foreach ($doc->lines()->whereNotNull('item_id')->with('item')->get()->sortBy('item_id') as $line) {
            // Purchases set the cost (net of discount, per base unit); returns come back at average.
            $cost = $direction > 0 && ! $doc->type->isSale() ? $line->taxable / ($line->qty * $line->unit_factor) : null;
            $applied = $this->ledger->move($line->item, $doc->warehouse_id, $direction * $line->qty * $line->unit_factor,
                $doc->type->value, $line->batch_id, $cost, 'document', $doc->id);
            $line->update(['unit_cost' => $applied]);
        }
    }

    /** A credit/debit note raised from a bill or invoice reduces what is still owed on it. */
    private function applyCredit(Document $note, ?Document $source): void
    {
        if (! $source || ! in_array($note->type, [DocType::CreditNote, DocType::DebitNote], true)) {
            return;
        }
        $applied = max(0, min($note->total, $source->balance));
        $source->increment('settled', $applied);
        $note->update(['settled' => $applied, 'meta' => ($note->meta ?? []) + ['applied' => $applied]]);
    }

    private function revertCredit(Document $note): void
    {
        $applied = $note->meta['applied'] ?? 0;
        if ($applied > 0 && $note->source) {
            $note->source->decrement('settled', $applied);
        }
    }

    /** Recompute the source's status from what is left on it. */
    private function refreshSource(?Document $source): void
    {
        if (! $source) {
            return;
        }
        $source->refresh();
        if ($source->type->isPayable()) {
            $source->update(['status' => self::paymentStatus($source)]);

            return;
        }
        $done = (float) $source->lines()->sum('fulfilled_qty');
        $open = $source->lines()->whereColumn('fulfilled_qty', '<', 'qty')->exists();
        $source->update(['status' => $done <= 0 ? $source->type->initialStatus() : ($open ? 'partial' : 'closed')]);
    }

    public static function paymentStatus(Document $doc): string
    {
        return $doc->balance <= 0 ? 'paid' : ($doc->settled > 0 ? 'partial' : 'unpaid');
    }

    private function checkCreditLimit(Document $doc, ?Party $party): void
    {
        if ($doc->type !== DocType::Invoice || ! $party || $party->credit_limit <= 0) {
            return;
        }
        $due = $party->due();
        if ($due > $party->credit_limit && ! auth()->user()?->allows('approve')) {
            throw new RuleViolationException("This would take {$party->name} over the credit limit of {$party->credit_limit}.");
        }
    }
}
