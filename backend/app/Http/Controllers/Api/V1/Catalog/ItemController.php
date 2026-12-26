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
use App\Services\AuditService;
use App\Services\PlanLimitService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ItemController extends Controller
{
    public function index(Request $request)
    {
        $items = Item::query()
            ->withSum('balances as on_hand', 'qty')
            ->when($request->query('q'), fn ($q, $term) => $q->where(fn ($w) => $w->whereLike('name', $this->like($term))
                ->orWhereLike('sku', $this->like($term))->orWhere('barcode', $term)))
            ->when($request->query('category'), fn ($q, $c) => $q->where('category', $c))
            ->when($request->boolean('low'), fn ($q) => $q->where('reorder_level', '>', 0)->whereRaw('(select coalesce(sum(qty),0) from stock_balances b where b.item_id = items.id) <= items.reorder_level'))
            ->when(! $request->boolean('all'), fn ($q) => $q->where('is_active', true))
            ->orderBy('name')
            ->paginate($this->perPage($request));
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
            $item->update($this->attributes($data));
            $this->syncChildren($item, $data);
            $audit->log('updated', "Item {$item->sku} {$item->name}", 'item', $item->id);

            return $item;
        });
    }

    public function ledger(Request $request, int $id)
    {
        Item::findOrFail($id);
        $rows = StockMovement::with('warehouse:id,name', 'batch:id,batch_no', 'user:id,name')->where('item_id', $id)
            ->select('stock_movements.*')
            ->selectRaw('sum(qty) over (order by id) as running')
            ->orderByDesc('id')->paginate($this->perPage($request));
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

        return Batch::with('item:id,name,sku,unit')
            ->select('batches.*')
            ->selectRaw('(select coalesce(sum(qty),0) from stock_balances b where b.batch_id = batches.id) as on_hand')
            ->when($request->boolean('expiring'), fn ($q) => $q->whereDate('expiry_date', '<=', now()->addDays($days)))
            ->orderByRaw('expiry_date is null')->orderBy('expiry_date')
            ->paginate($this->perPage($request));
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
