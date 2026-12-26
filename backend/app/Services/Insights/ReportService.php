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
        $byParty = fn (string $type) => ["select p.name as party, count(*) as documents, sum(d.taxable) as taxable, sum(d.total) as total from documents d left join parties p on p.id = d.party_id
            where d.company_id = ? and d.type = '{$type}' and d.status <> 'cancelled' and d.date between ? and ? group by p.name order by total desc", $period];
        [$today, $ago30, $ago60] = array_map(fn (int $days) => now()->subDays($days)->toDateString(), [0, 30, 60]);
        $due = 'coalesce(d.due_date, d.date)';
        $ageing = fn (string $type) => ["select coalesce(p.name,'Walk-in') as party,
            sum(case when {$due} >= '{$today}' then d.total - d.settled else 0 end) as not_due,
            sum(case when {$due} < '{$today}' and {$due} >= '{$ago30}' then d.total - d.settled else 0 end) as days_1_30,
            sum(case when {$due} < '{$ago30}' and {$due} >= '{$ago60}' then d.total - d.settled else 0 end) as days_31_60,
            sum(case when {$due} < '{$ago60}' then d.total - d.settled else 0 end) as over_60,
            sum(d.total - d.settled) as total
            from documents d left join parties p on p.id = d.party_id
            where d.company_id = ? and d.type = '{$type}' and d.status <> 'cancelled' and d.settled < d.total group by 1 order by total desc", [$company]];

        [$sql, $bindings] = match ($report) {
            'sales-by-item' => ["select i.sku, i.name, sum(l.qty * l.unit_factor) as qty, sum(l.taxable) as taxable, sum(l.total) as total from document_lines l
                join documents d on d.id = l.document_id join items i on i.id = l.item_id
                where d.company_id = ? and d.type = 'invoice' and d.status <> 'cancelled' and d.date between ? and ? group by i.sku, i.name order by total desc", $period],
            'sales-by-customer' => $byParty('invoice'),
            'purchases-by-supplier' => $byParty('bill'),
            'day-book' => ["select * from (
                select d.date, d.type, d.number, p.name as party, d.total as amount from documents d left join parties p on p.id = d.party_id where d.company_id = ? and d.status <> 'cancelled' and d.date between ? and ?
                union all select m.date, concat('payment_', m.direction), m.number, p.name, m.amount from payments m left join parties p on p.id = m.party_id where m.company_id = ? and m.status = 'posted' and m.date between ? and ?
                union all select e.date, 'expense', e.category, e.vendor, e.amount from expenses e where e.company_id = ? and e.date between ? and ?
                ) x order by date desc, number desc limit 5000", [...$period, ...$period, ...$period]],
            'stock-summary' => ['select i.sku, i.name, w.name as warehouse, sum(b.qty) as qty, i.unit, round(sum(b.qty) * i.avg_cost, 2) as value from stock_balances b
                join items i on i.id = b.item_id join warehouses w on w.id = b.warehouse_id where b.company_id = ? group by i.sku, i.name, w.name, i.unit, i.avg_cost having sum(b.qty) <> 0 order by i.name, w.name', [$company]],
            'stock-movement' => ['select i.sku, i.name, sum(case when m.qty > 0 then m.qty else 0 end) as qty_in, sum(case when m.qty < 0 then -m.qty else 0 end) as qty_out from stock_movements m
                join items i on i.id = m.item_id where m.company_id = ? and m.created_at >= ? and m.created_at < ? group by i.sku, i.name order by qty_out desc', [$company, $from, Carbon::parse($to)->addDay()->toDateString()]],
            'low-stock' => ['select i.sku, i.name, coalesce(sum(b.qty),0) as on_hand, i.reorder_level, i.reorder_qty from items i left join stock_balances b on b.item_id = i.id
                where i.company_id = ? and i.is_active and i.reorder_level > 0 group by i.id having coalesce(sum(b.qty),0) <= i.reorder_level order by i.name', [$company]],
            'receivables-ageing' => $ageing('invoice'),
            'payables-ageing' => $ageing('bill'),
            default => abort(404, 'No such report.'),
        };

        return DB::select($sql, $bindings);
    }
}
