<?php

namespace App\Http\Controllers\Api\V1\Stock;

use App\Http\Controllers\Controller;
use App\Http\Requests\Stock\SaveBranchRequest;
use App\Http\Requests\Stock\SaveWarehouseRequest;
use App\Http\Requests\Stock\StoreStockOrderRequest;
use App\Models\Branch;
use App\Models\StockBalance;
use App\Models\StockOrder;
use App\Models\Warehouse;
use App\Services\PlanLimitService;
use App\Services\Stock\StockOrderService;
use Illuminate\Http\Request;

class StockController extends Controller
{
    public function warehouses(Request $request)
    {
        $costs = $request->user()->role->can('costs.view');

        return Warehouse::with('branch:id,name')->orderBy('name')->get()->map(fn ($w) => $w->toArray() + array_filter([
            'sku_count' => StockBalance::where('warehouse_id', $w->id)->where('qty', '>', 0)->distinct()->count('item_id'),
            'value' => $costs ? round((float) StockBalance::where('warehouse_id', $w->id)->join('items', 'items.id', '=', 'stock_balances.item_id')->sum(\DB::raw('stock_balances.qty * items.avg_cost')), 2) : null,
        ], fn ($v) => $v !== null));
    }

    public function saveWarehouse(SaveWarehouseRequest $request, ?int $id = null)
    {
        $data = $request->validated();
        Branch::findOrFail($data['branch_id']);
        $warehouse = $id ? Warehouse::findOrFail($id) : new Warehouse;
        $warehouse->fill($data)->save();

        return $warehouse;
    }

    public function branches()
    {
        return Branch::orderBy('name')->get();
    }

    public function saveBranch(SaveBranchRequest $request, PlanLimitService $limit, ?int $id = null)
    {
        $data = $request->validated();
        if (! $id) {
            $limit->ensureRoom('branches', Branch::count());
        }
        $branch = $id ? Branch::findOrFail($id) : new Branch;
        $branch->fill($data)->save();

        return $branch;
    }

    public function balances(Request $request)
    {
        return StockBalance::with('item:id,name,sku,unit,avg_cost,barcode', 'warehouse:id,name', 'batch:id,batch_no,expiry_date')
            ->when($request->query('warehouse_id'), fn ($q, $w) => $q->where('warehouse_id', (int) $w))
            ->when($request->query('item_id'), fn ($q, $i) => $q->where('item_id', (int) $i))
            ->where('qty', '!=', 0)->orderBy('item_id')->paginate($this->perPage($request));
    }

    public function orders(Request $request)
    {
        return StockOrder::with('warehouse:id,name', 'toWarehouse:id,name')->withCount('lines')
            ->when($request->query('type'), fn ($q, $t) => $q->where('type', $t))
            ->orderByDesc('id')->paginate($this->perPage($request));
    }

    public function order(int $id)
    {
        return StockOrder::with('lines.item', 'lines.batch', 'warehouse', 'toWarehouse')->findOrFail($id);
    }

    public function createOrder(StoreStockOrderRequest $request, StockOrderService $service)
    {
        $data = $request->validated();

        return response()->json($service->create($data['type'], $data), 201);
    }

    public function postCount(int $id, StockOrderService $service)
    {
        return $service->postCount(StockOrder::findOrFail($id));
    }
}
