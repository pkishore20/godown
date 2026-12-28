<?php

namespace App\Http\Controllers\Api\V1\Catalog;

use App\Exceptions\RuleViolationException;
use App\Http\Controllers\Controller;
use App\Http\Requests\Catalog\SaveItemRequest;
use App\Http\Requests\Catalog\SavePriceListRequest;
use App\Models\Batch;
use App\Models\Company;
use App\Models\Item;
use App\Models\PriceList;
use App\Models\StockMovement;
use App\Models\Warehouse;
use App\Services\AuditService;
use App\Services\PlanLimitService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ItemController extends Controller
{
    public function index(Request $request)
    {
        $query = Item::query()
            ->withSum('balances as on_hand', 'qty')
            ->when($request->query('q'), fn ($q, $term) => $q->where(fn ($w) => $w->whereLike('name', $this->like($term))
                ->orWhereLike('sku', $this->like($term))->orWhere('barcode', $term)))
            ->when($request->query('category'), fn ($q, $c) => $q->where('category', $c))
            ->when($request->boolean('low'), fn ($q) => $q->where('reorder_level', '>', 0)->whereRaw('(select coalesce(sum(qty),0) from stock_balances b where b.item_id = items.id) <= items.reorder_level'))
            ->when(! $request->boolean('all'), fn ($q) => $q->where('is_active', true))
            ->orderBy('name');
        $this->sorted($query, $request, ['sku' => 'sku', 'name' => 'name', 'category' => 'category', 'on_hand' => 'on_hand', 'sale_price' => 'sale_price']);

        if ($this->wantsFile($request, 'items')) {
            return $this->file('items', $query->lazy()->map(function (Item $i) {
                $row = $i->toArray();

                return ['sku' => $i->sku, 'name' => $i->name, 'category' => $i->category, 'unit' => $i->unit,
                    'on_hand' => (float) $i->on_hand, 'reorder_level' => $i->reorder_level, 'sale_price' => $i->sale_price]
                    + array_intersect_key($row, ['purchase_price' => 1, 'avg_cost' => 1]);
            }));
        }

        $items = $query->paginate($this->perPage($request));
        $items->getCollection()->each(fn ($i) => $i->on_hand = (float) $i->on_hand);

        return $items;
    }

    public function show(int $id)
    {
        $item = Item::with(['units', 'components.item', 'batches', 'balances.warehouse', 'balances.batch'])->findOrFail($id);

        return $item->toArray() + ['on_hand' => (float) $item->balances->sum('qty')];
    }

    public function store(SaveItemRequest $request, PlanLimitService $limit, AuditService $audit)
    {
        $data = $request->validated();
        $limit->ensureRoom('items', Item::count());

        return DB::transaction(function () use ($data, $audit) {
            $item = Item::create($this->attributes($data));
            $this->syncChildren($item, $data);
            $audit->log('created', "Item {$item->sku} {$item->name}", 'item', $item->id);

            return response()->json($item, 201);
        });
    }

    public function update(SaveItemRequest $request, int $id, AuditService $audit)
    {
        $item = Item::findOrFail($id);
        $data = $request->validated();

        return DB::transaction(function () use ($item, $data, $audit) {
            $moved = StockMovement::where('item_id', $item->id)->exists();
            foreach (['unit', 'track_batch', 'is_kit'] as $locked) {
                if ($moved && array_key_exists($locked, $data) && $data[$locked] != $item->$locked) {
                    throw new RuleViolationException("The {$locked} setting cannot change once the item has stock history.");
                }
            }
            $before = $item->getRawOriginal();
            $item->update($this->attributes($data));
            $this->syncChildren($item, $data);
            $audit->log('updated', "Item {$item->sku} {$item->name}", 'item', $item->id, $audit->diff($item, $before));

            return $item;
        });
    }

    public function ledger(Request $request, int $id)
    {
        Item::findOrFail($id);
        // The running balance is worked out over every movement first, so a search does not change it.
        $all = StockMovement::where('item_id', $id)->select('stock_movements.*')->selectRaw('sum(qty) over (order by id) as running');
        $query = StockMovement::query()->fromSub($all, 'stock_movements')->with('warehouse:id,name', 'batch:id,batch_no', 'user:id,name')
            ->when($request->query('q'), fn ($q, $t) => $q->where(fn ($w) => $w->whereLike('reason', $this->like($t))
                ->orWhereHas('warehouse', fn ($x) => $x->whereLike('name', $this->like($t)))))
            ->orderByDesc('id');
        $this->sorted($query, $request, ['date' => 'created_at', 'reason' => 'reason', 'qty' => 'qty',
            'warehouse' => Warehouse::select('name')->whereColumn('warehouses.id', 'stock_movements.warehouse_id')]);
        if ($this->wantsFile($request, 'items')) {
            return $this->file('stock-ledger', $query->lazy()->map(fn (StockMovement $m) => [
                'date' => substr((string) $m->created_at, 0, 10), 'reason' => $m->reason, 'warehouse' => $m->warehouse->name,
                'by' => $m->user->name ?? 'System', 'change' => $m->qty, 'balance' => (float) $m->running,
            ]));
        }
        $rows = $query->paginate($this->perPage($request));
        $rows->getCollection()->each(fn ($r) => $r->running = (float) $r->running);

        return $rows;
    }

    public function categories()
    {
        return Item::whereNotNull('category')->distinct()->orderBy('category')->pluck('category');
    }

    public function batches(Request $request)
    {
        $days = (int) Company::findOrFail($this->companyId())->setting('expiry_alert_days');

        $query = Batch::with('item:id,name,sku,unit')
            ->select('batches.*')
            ->selectRaw('(select coalesce(sum(qty),0) from stock_balances b where b.batch_id = batches.id) as on_hand')
            ->when($request->boolean('expiring'), fn ($q) => $q->whereDate('expiry_date', '<=', now()->addDays($days)))
            ->when($request->query('q'), fn ($q, $t) => $q->where(fn ($w) => $w->whereLike('batch_no', $this->like($t))
                ->orWhereHas('item', fn ($i) => $i->whereLike('name', $this->like($t)))))
            ->orderByRaw('expiry_date is null')->orderBy('expiry_date');
        $this->sorted($query, $request, ['batch' => 'batch_no', 'expiry' => 'expiry_date', 'on_hand' => 'on_hand',
            'item' => Item::select('name')->whereColumn('items.id', 'batches.item_id')]);
        if ($this->wantsFile($request, 'items')) {
            return $this->file('batches', $query->lazy()->map(fn (Batch $b) => [
                'batch' => $b->batch_no, 'item' => $b->item->name, 'expiry_date' => $b->expiry_date?->format('Y-m-d'), 'on_hand' => (float) $b->getAttribute('on_hand'), 'unit' => $b->item->unit,
            ]));
        }

        return $query->paginate($this->perPage($request));
    }

    public function priceLists()
    {
        return PriceList::with('prices.item:id,name,sku,sale_price')->orderBy('name')->get();
    }

    public function savePriceList(SavePriceListRequest $request, ?int $id = null)
    {
        $data = $request->validated();

        return DB::transaction(function () use ($data, $id) {
            $list = $id ? PriceList::findOrFail($id) : new PriceList;
            $list->fill(['name' => $data['name']])->save();
            $list->prices()->delete();
            foreach ($data['prices'] ?? [] as $p) {
                Item::findOrFail($p['item_id']);
                $list->prices()->create($p);
            }

            return $list->load('prices');
        });
    }

    private function attributes(array $data): array
    {
        return array_diff_key($data, ['units' => 1, 'components' => 1]);
    }

    private function syncChildren(Item $item, array $data): void
    {
        if (array_key_exists('units', $data)) {
            $item->units()->delete();
            foreach ($data['units'] as $u) {
                $item->units()->create($u);
            }
        }
        if (array_key_exists('components', $data)) {
            $item->components()->delete();
            foreach ($item->is_kit ? $data['components'] : [] as $c) {
                $part = Item::findOrFail($c['item_id']);
                if ($part->is_kit || $part->id === $item->id || $part->track_batch) {
                    throw new RuleViolationException("{$part->name} cannot be a kit component.");
                }
                $item->components()->create($c);
            }
        }
    }
}
