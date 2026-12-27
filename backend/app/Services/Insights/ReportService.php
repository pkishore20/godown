<?php

namespace App\Services\Insights;

use App\Support\Tenant;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/** The query behind each report; every one is filtered by company. */
class ReportService
{
    public function __construct(private Tenant $tenant) {}

    /** @return list<object> */
    public function run(string $report, string $from, string $to): array
    {
        $company = $this->tenant->id();
        $period = [$company, $from, $to];
        $byParty = fn (string $type) => ["select p.name as party, p.gstin, p.phone, count(*) as documents, max(d.date) as last_date, sum(d.taxable) as taxable,
            sum(d.cgst) as cgst, sum(d.sgst) as sgst, sum(d.igst) as igst, sum(d.total) as total, sum(d.settled) as paid, sum(d.total - d.settled) as balance
            from documents d left join parties p on p.id = d.party_id
            where d.company_id = ? and d.type = '{$type}' and d.status <> 'cancelled' and d.date between ? and ? group by p.name, p.gstin, p.phone order by total desc", $period];
        [$today, $ago30, $ago60] = array_map(fn (int $days) => now()->subDays($days)->toDateString(), [0, 30, 60]);
        $due = 'coalesce(d.due_date, d.date)';
        $ageing = fn (string $type) => ["select coalesce(p.name,'Walk-in') as party, p.phone, p.gstin, count(*) as documents, min({$due}) as since,
            sum(case when {$due} >= '{$today}' then d.total - d.settled else 0 end) as not_due,
            sum(case when {$due} < '{$today}' and {$due} >= '{$ago30}' then d.total - d.settled else 0 end) as days_1_30,
            sum(case when {$due} < '{$ago30}' and {$due} >= '{$ago60}' then d.total - d.settled else 0 end) as days_31_60,
            sum(case when {$due} < '{$ago60}' then d.total - d.settled else 0 end) as over_60,
            sum(d.total - d.settled) as total
            from documents d left join parties p on p.id = d.party_id
            where d.company_id = ? and d.type = '{$type}' and d.status <> 'cancelled' and d.settled < d.total group by p.name, p.phone, p.gstin order by total desc", [$company]];

        [$sql, $bindings] = match ($report) {
            'sales-by-item' => ["select i.sku, i.name, i.category, i.hsn, i.unit, count(distinct d.id) as invoices, sum(l.qty * l.unit_factor) as qty,
                round(sum(l.taxable) / nullif(sum(l.qty * l.unit_factor), 0), 2) as avg_price, sum(l.taxable) as taxable, sum(l.tax_amount) as tax, sum(l.total) as total from document_lines l
                join documents d on d.id = l.document_id join items i on i.id = l.item_id
                where d.company_id = ? and d.type = 'invoice' and d.status <> 'cancelled' and d.date between ? and ? group by i.sku, i.name, i.category, i.hsn, i.unit order by total desc", $period],
            'sales-by-customer' => $byParty('invoice'),
            'purchases-by-supplier' => $byParty('bill'),
            'day-book' => ["select * from (
                select d.date, d.type, d.number, p.name as party, d.party_ref as reference, d.status, null as method, d.cgst + d.sgst + d.igst as tax, d.total as amount
                    from documents d left join parties p on p.id = d.party_id where d.company_id = ? and d.status <> 'cancelled' and d.date between ? and ?
                union all select m.date, concat('payment_', m.direction), m.number, p.name, m.reference, m.status, m.method, 0, m.amount
                    from payments m left join parties p on p.id = m.party_id where m.company_id = ? and m.status = 'posted' and m.date between ? and ?
                union all select e.date, 'expense', e.category, e.vendor, e.notes, null, e.method, e.tax_amount, e.amount from expenses e where e.company_id = ? and e.date between ? and ?
                ) x order by date desc, number desc limit 5000", [...$period, ...$period, ...$period]],
            'stock-summary' => ['select i.sku, i.name, i.category, w.name as warehouse, sum(b.qty) as qty, i.unit, i.reorder_level, i.sale_price, round(sum(b.qty) * i.avg_cost, 2) as value from stock_balances b
                join items i on i.id = b.item_id join warehouses w on w.id = b.warehouse_id where b.company_id = ? group by i.sku, i.name, i.category, w.name, i.unit, i.reorder_level, i.sale_price, i.avg_cost having sum(b.qty) <> 0 order by i.name, w.name', [$company]],
            'stock-movement' => ['select i.sku, i.name, i.category, i.unit, count(*) as movements, sum(case when m.qty > 0 then m.qty else 0 end) as qty_in,
                sum(case when m.qty < 0 then -m.qty else 0 end) as qty_out, sum(m.qty) as net_qty from stock_movements m
                join items i on i.id = m.item_id where m.company_id = ? and m.created_at >= ? and m.created_at < ? group by i.sku, i.name, i.category, i.unit order by qty_out desc', [$company, $from, Carbon::parse($to)->addDay()->toDateString()]],
            'low-stock' => ['select i.sku, i.name, i.category, i.unit, coalesce(sum(b.qty),0) as on_hand, i.reorder_level, i.reorder_qty, i.reorder_level - coalesce(sum(b.qty),0) as shortfall_qty, i.sale_price
                from items i left join stock_balances b on b.item_id = i.id where i.company_id = ? and i.is_active and i.reorder_level > 0
                group by i.id, i.sku, i.name, i.category, i.unit, i.reorder_level, i.reorder_qty, i.sale_price having coalesce(sum(b.qty),0) <= i.reorder_level order by i.name', [$company]],
            'receivables-ageing' => $ageing('invoice'),
            'payables-ageing' => $ageing('bill'),
            default => abort(404, 'No such report.'),
        };

        return DB::select($sql, $bindings);
    }
}
