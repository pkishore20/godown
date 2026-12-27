<?php

namespace App\Http\Controllers\Api\V1\Insights;

use App\Http\Controllers\Controller;
use App\Models\Batch;
use App\Models\Document;
use App\Models\Item;
use App\Models\StockBalance;
use App\Models\StockMovement;
use App\Models\Warehouse;
use Illuminate\Http\Request;

/** The home screen's picture of the stock. Money values are cost, so they need costs.view. */
class InventoryDashboardController extends Controller
{
    public function __invoke(Request $request)
    {
        $data = $request->validate(['days' => 'nullable|integer|in:7,14,30']);
        $days = (int) ($data['days'] ?? 14);
        $costs = $request->user()->allows('costs.view');

        $items = Item::where('is_active', true)->where('is_kit', false)->withSum('balances as on_hand', 'qty')->get();
        $stocked = $items->map(fn (Item $i) => [
            'id' => $i->id, 'name' => $i->name, 'sku' => $i->sku, 'unit' => $i->unit,
            'category' => $i->category ?: 'Uncategorised',
            'on_hand' => (float) $i->on_hand,
            'reorder_level' => (float) $i->reorder_level,
            'value' => (float) $i->on_hand * (float) $i->avg_cost,
        ]);
        $out = $stocked->filter(fn ($i) => $i['on_hand'] <= 0);
        $low = $stocked->filter(fn ($i) => $i['on_hand'] > 0 && $i['reorder_level'] > 0 && $i['on_hand'] <= $i['reorder_level']);

        // Categories are compared by value where the role may see it, otherwise by quantity.
        $measure = $costs ? 'value' : 'on_hand';
        $categories = $stocked->groupBy('category')
            ->map(fn ($group, $name) => ['label' => (string) $name, 'value' => round((float) $group->sum($measure), 2)])
            ->sortByDesc('value')->values();
        if ($categories->count() > 4) {
            $categories = $categories->take(3)->push(['label' => 'Others', 'value' => round((float) $categories->slice(3)->sum('value'), 2)]);
        }

        $balances = StockBalance::with('item:id,avg_cost')->get()->groupBy('warehouse_id');
        $warehouses = Warehouse::orderBy('name')->get()->map(fn (Warehouse $w) => [
            'name' => $w->name,
            'qty' => round((float) $balances->get($w->id)?->sum('qty'), 3),
            'value' => $costs ? round((float) $balances->get($w->id)?->sum(fn (StockBalance $b) => $b->qty * (float) $b->item?->avg_cost), 2) : null,
        ]);

        // A transfer moves stock between warehouses; nothing enters or leaves the business.
        $since = now()->subDays($days - 1)->startOfDay();
        $moved = StockMovement::where('created_at', '>=', $since)->whereNotIn('reason', ['transfer_in', 'transfer_out'])
            ->get(['qty', 'created_at'])->groupBy(fn (StockMovement $m) => substr((string) $m->created_at, 0, 10));
        $movement = collect(range($days - 1, 0))->map(function ($ago) use ($moved) {
            $date = now()->subDays($ago)->toDateString();
            $rows = $moved->get($date) ?? collect();

            return ['date' => $date, 'in' => round((float) $rows->where('qty', '>', 0)->sum('qty'), 3), 'out' => round((float) -$rows->where('qty', '<', 0)->sum('qty'), 3)];
        });

        $open = fn (string $type) => Document::where('type', $type)->whereIn('status', ['confirmed', 'partial'])->count();

        return [
            'items' => $stocked->count(),
            'units' => round((float) $stocked->sum('on_hand'), 3),
            'value' => $costs ? round((float) $stocked->sum('value'), 2) : null,
            'low' => $low->count(),
            'out' => $out->count(),
            'to_receive' => $open('purchase_order'),
            'to_dispatch' => $open('sales_order'),
            'categories' => $categories,
            'warehouses' => $warehouses,
            'movement' => $movement,
            'recent' => StockMovement::with('item:id,name,unit', 'warehouse:id,name')->orderByDesc('id')->limit(7)->get(),
            'attention' => $out->concat($low)->take(8)->map(fn ($i) => collect($i)->except('value', 'category'))->values(),
            'expiring' => Batch::with('item:id,name,unit')->select('batches.*')
                ->selectRaw('(select coalesce(sum(qty),0) from stock_balances b where b.batch_id = batches.id) as on_hand')
                ->whereNotNull('expiry_date')
                ->whereRaw('(select coalesce(sum(qty),0) from stock_balances b where b.batch_id = batches.id) > 0')
                ->orderBy('expiry_date')->limit(6)->get(),
        ];
    }
}
