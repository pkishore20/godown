<?php

namespace App\Services\Insights;

use App\Models\Batch;
use App\Models\Company;
use App\Models\DayClose;
use App\Models\Decision;
use App\Models\Document;
use App\Models\Item;
use App\Models\StockMovement;
use App\Models\StockOrder;
use App\Models\User;
use App\Support\Tenant;
use Illuminate\Support\Facades\DB;

/** Advisor, trust score and leak watch: all derived from the books, nothing hand-entered. */
class InsightService
{
    public function __construct(private Tenant $tenant) {}

    private function stocked()
    {
        return Item::where('is_active', true)->where('is_kit', false)->select('items.*')
            ->selectRaw('(select coalesce(sum(qty),0) from stock_balances b where b.item_id = items.id) as on_hand');
    }

    public function decisions(): array
    {
        $company = Company::findOrFail($this->tenant->id());
        $lowStock = (bool) $company->setting('low_stock_alerts');
        $overdue = (bool) $company->setting('overdue_alerts');
        $items = $this->stocked()->get();
        $out = [];
        $add = function (string $key, string $kind, string $severity, string $title, string $detail, string $link, float $value = 0) use (&$out) {
            $out[] = compact('key', 'kind', 'severity', 'title', 'detail', 'link', 'value');
        };

        foreach ($items as $i) {
            if ($lowStock && $i->reorder_level > 0 && $i->on_hand <= $i->reorder_level) {
                $add("reorder:{$i->id}", 'reorder', $i->on_hand <= 0 ? 'high' : 'medium', "Reorder {$i->name}", 'Only '.(float) $i->on_hand." {$i->unit} left; reorder level {$i->reorder_level}.", '/purchases/reorder', $i->reorder_qty * $i->purchase_price);
            }
            if ($i->sale_price > 0 && $i->avg_cost > $i->sale_price) {
                $add("price:{$i->id}", 'price', 'high', "{$i->name} sells below cost", 'Cost '.round($i->avg_cost, 2).", price {$i->sale_price}.", "/items/{$i->id}");
            }
        }
        $recent = StockMovement::where('qty', '<', 0)->where('created_at', '>=', now()->subDays(60))->distinct()->pluck('item_id')->flip();
        $old = StockMovement::where('created_at', '<', now()->subDays(60))->distinct()->pluck('item_id')->flip();
        foreach ($items as $i) {
            if ($i->on_hand > 0 && $old->has($i->id) && ! $recent->has($i->id)) {
                $add("dead:{$i->id}", 'dead_stock', 'low', "{$i->name} has not moved in 60 days", 'Consider a discount or a return to the supplier.', "/items/{$i->id}", $i->on_hand * $i->avg_cost);
            }
        }
        if ($overdue) {
            Document::with('party:id,name')->where('type', 'invoice')->where('status', '!=', 'cancelled')->whereColumn('settled', '<', 'total')
                ->whereDate('due_date', '<', now())->orderBy('due_date')->limit(50)->get()
                ->each(fn ($d) => $add("overdue:{$d->id}", 'collect', 'high', 'Collect '.number_format($d->balance, 2).' from '.($d->party->name ?? 'walk-in'), "{$d->number} was due {$d->due_date->format('d M')}.", "/sales/invoice/{$d->id}", $d->balance));
        }
        Batch::with('item:id,name')->whereDate('expiry_date', '<=', now()->addDays((int) $company->setting('expiry_alert_days')))
            ->whereRaw('(select coalesce(sum(qty),0) from stock_balances b where b.batch_id = batches.id) > 0')->get()
            ->each(fn ($b) => $add("expiry:{$b->id}", 'expiry', $b->expiry_date->isPast() ? 'high' : 'medium', "{$b->item->name} batch {$b->batch_no} ".($b->expiry_date->isPast() ? 'has expired' : 'expires soon'), "Expiry {$b->expiry_date->format('d M Y')}.", '/items/batches'));

        // Answered advice stays away for a week, then returns if the books still say so.
        $hidden = Decision::where('updated_at', '>', now()->subDays(7))->pluck('key')->flip();
        $rank = ['high' => 0, 'medium' => 1, 'low' => 2];

        return collect($out)->reject(fn ($d) => $hidden->has($d['key']))->sortBy(fn ($d) => $rank[$d['severity']])->values()->all();
    }

    /** Leave out advice about areas the user cannot open. */
    public function visibleTo(User $user, array $decisions): array
    {
        $need = ['reorder' => 'purchases.view', 'price' => 'items.edit', 'dead_stock' => 'items.view', 'collect' => 'sales.view', 'expiry' => 'stock.view'];
        $allowed = array_values(array_filter($decisions, fn ($d) => $user->allows($need[$d['kind']])));
        if ($user->allows('costs.view')) {
            return $allowed;
        }
        // "Sells below cost" says what the cost is near; reorder and dead-stock amounts are quantity times cost.
        $allowed = array_values(array_filter($allowed, fn ($d) => $d['kind'] !== 'price'));

        return array_map(fn ($d) => in_array($d['kind'], ['reorder', 'dead_stock'], true) ? ['value' => 0] + $d : $d, $allowed);
    }

    public function trustScore(): array
    {
        $since = now()->subDays(30);
        $negative = $this->stocked()->get()->filter(fn ($i) => $i->on_hand < 0)->count();
        $counts = StockOrder::where('type', 'count')->where('status', 'posted')->where('created_at', '>=', $since)->count();
        $invoices = Document::where('type', 'invoice')->where('created_at', '>=', $since);
        $total = (clone $invoices)->count();
        $cancelled = (clone $invoices)->where('status', 'cancelled')->count();
        $due = (float) Document::where('type', 'invoice')->where('status', '!=', 'cancelled')->sum(DB::raw('total - settled'));
        $overdue = (float) Document::where('type', 'invoice')->where('status', '!=', 'cancelled')->whereDate('due_date', '<', now())->sum(DB::raw('total - settled'));
        $closes = DayClose::where('date', '>=', $since->toDateString())->count();

        $parts = [
            ['label' => 'No negative stock', 'max' => 25, 'score' => max(0, 25 - $negative * 5), 'hint' => "{$negative} items below zero"],
            ['label' => 'Stock is counted', 'max' => 20, 'score' => min(20, $counts * 5), 'hint' => "{$counts} counts posted in 30 days"],
            ['label' => 'Few cancelled bills', 'max' => 15, 'score' => $total ? max(0, (int) round(15 - 100 * $cancelled / $total)) : 15, 'hint' => "{$cancelled} of {$total} invoices cancelled"],
            ['label' => 'Money collected on time', 'max' => 20, 'score' => $due > 0 ? (int) round(20 * (1 - $overdue / $due)) : 20, 'hint' => number_format($overdue, 2).' overdue'],
            ['label' => 'Days closed', 'max' => 20, 'score' => min(20, $closes), 'hint' => "{$closes} day closes in 30 days"],
        ];

        return ['score' => array_sum(array_column($parts, 'score')), 'parts' => $parts];
    }

    public function leaks(): array
    {
        $since = now()->subDays(30);
        $company = Company::findOrFail($this->tenant->id());
        $cost = 'coalesce(nullif(l.unit_cost, 0), s.unit_cost, 0)';
        $belowCost = DB::table('document_lines as l')->join('documents as d', 'd.id', '=', 'l.document_id')->join('items as i', 'i.id', '=', 'l.item_id')
            // A bill raised from a challan moves no stock, so the cost sits on the challan line.
            ->leftJoin('document_lines as s', 's.id', '=', 'l.source_line_id')
            ->where('d.company_id', $this->tenant->id())->where('d.type', 'invoice')->where('d.status', '!=', 'cancelled')->where('d.date', '>=', $since->toDateString())
            ->whereRaw("{$cost} > 0 and l.taxable < l.qty * l.unit_factor * {$cost}")
            ->get(['d.id', 'd.number', 'i.name', DB::raw("round(l.qty * l.unit_factor * {$cost} - l.taxable, 2) as loss")]);
        $heavy = DB::table('document_lines as l')->join('documents as d', 'd.id', '=', 'l.document_id')
            ->where('d.company_id', $this->tenant->id())->where('d.type', 'invoice')->where('d.status', '!=', 'cancelled')->where('d.date', '>=', $since->toDateString())
            ->where('l.discount_pct', '>', $company->setting('discount_approval_above'))->get(['d.id', 'd.number', 'l.description', 'l.discount_pct']);

        return [
            'below_cost' => $belowCost,
            'heavy_discounts' => $heavy,
            'stock_written_off' => StockMovement::with('item:id,name', 'user:id,name')->whereIn('reason', ['adjustment', 'count'])->where('qty', '<', 0)->where('created_at', '>=', $since)->orderByDesc('id')->limit(100)->get(),
            'cash_short' => DayClose::where('variance', '<', 0)->where('date', '>=', $since->toDateString())->orderByDesc('date')->get(),
            'cancelled' => Document::where('type', 'invoice')->where('status', 'cancelled')->where('updated_at', '>=', $since)->get(['id', 'number', 'total', 'meta']),
        ];
    }
}
