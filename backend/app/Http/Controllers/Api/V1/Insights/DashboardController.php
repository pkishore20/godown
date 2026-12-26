<?php

namespace App\Http\Controllers\Api\V1\Insights;

use App\Enums\DocType;
use App\Http\Controllers\Controller;
use App\Models\Branch;
use App\Models\Company;
use App\Models\Document;
use App\Models\Item;
use App\Models\Party;
use App\Models\StockBalance;
use App\Models\User;
use App\Services\Accounts\AccountsService;
use App\Services\Insights\InsightService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    public function today(Request $request, InsightService $insights)
    {
        $role = $request->user()->role;
        $today = now()->toDateString();
        $sum = fn (string $type, string $from) => (float) Document::where('type', $type)->whereNotIn('status', ['cancelled', 'pending_approval'])->whereBetween('date', [$from, $today])->sum('total');
        $trend = Document::where('type', 'invoice')->where('status', '!=', 'cancelled')->where('date', '>=', now()->subDays(13)->toDateString())
            ->groupBy('date')->selectRaw('date, sum(total) as total')->pluck('total', 'date');

        return [
            'sales_today' => $role->can('sales.view') ? $sum('invoice', $today) : null,
            'sales_month' => $role->can('sales.view') ? $sum('invoice', now()->startOfMonth()->toDateString()) : null,
            'purchases_month' => $role->can('costs.view') && $role->can('purchases.view') ? $sum('bill', now()->startOfMonth()->toDateString()) : null,
            'receivable' => $role->can('sales.view') ? app(AccountsService::class)->due('customer') : null,
            'stock_value' => ! $role->can('costs.view') ? null : round((float) StockBalance::join('items', 'items.id', '=', 'stock_balances.item_id')->sum(DB::raw('stock_balances.qty * items.avg_cost')), 2),
            'trend' => $role->can('sales.view') ? collect(range(13, 0))->map(fn ($d) => ['date' => $day = now()->subDays($d)->toDateString(), 'total' => (float) ($trend[$day] ?? 0)])->values() : [],
            'to_pack' => Document::where('type', 'sales_order')->whereIn('status', ['confirmed', 'partial'])->count(),
            'approvals' => Document::where('status', 'pending_approval')->count(),
            'to_invoice' => Document::where('type', 'delivery_challan')->whereIn('status', ['posted', 'partial'])->count(),
            'low_stock' => Item::where('is_active', true)->where('reorder_level', '>', 0)->whereRaw('(select coalesce(sum(qty),0) from stock_balances b where b.item_id = items.id) <= items.reorder_level')->count(),
            'actions' => array_slice($this->visible($request, $insights->decisions()), 0, 6),
        ];
    }

    public function branches()
    {
        $since = now()->startOfMonth()->toDateString();
        $today = now()->toDateString();

        return Branch::orderBy('name')->get()->map(fn ($b) => [
            'id' => $b->id, 'name' => $b->name,
            'sales_month' => (float) Document::where('branch_id', $b->id)->where('type', 'invoice')->where('status', '!=', 'cancelled')->whereBetween('date', [$since, $today])->sum('total'),
            'receivable' => (float) Document::where('branch_id', $b->id)->where('type', 'invoice')->where('status', '!=', 'cancelled')->sum(DB::raw('total - settled')),
            'stock_value' => round((float) StockBalance::join('warehouses', 'warehouses.id', '=', 'stock_balances.warehouse_id')->join('items', 'items.id', '=', 'stock_balances.item_id')
                ->where('warehouses.branch_id', $b->id)->sum(DB::raw('stock_balances.qty * items.avg_cost')), 2),
        ]);
    }

    public function setup()
    {
        $company = Company::findOrFail($this->companyId());

        return [
            ['label' => 'Add your GSTIN and address', 'done' => filled($company->gstin) && filled($company->address), 'link' => '/settings/company'],
            ['label' => 'Add your first item', 'done' => Item::exists(), 'link' => '/items/new'],
            ['label' => 'Enter opening stock', 'done' => StockBalance::exists(), 'link' => '/stock/opening'],
            ['label' => 'Add a customer', 'done' => Party::where('type', 'customer')->exists(), 'link' => '/sales/customers'],
            ['label' => 'Invite your team', 'done' => User::forCompany($company->id)->count() > 1, 'link' => '/settings/users'],
            ['label' => 'Raise your first invoice', 'done' => Document::where('type', 'invoice')->exists(), 'link' => '/sales/invoice/new'],
        ];
    }

    public function actionCentre(Request $request, InsightService $insights)
    {
        return [
            'approvals' => $request->user()->role->can('approve') ? Document::with('party:id,name')->where('status', 'pending_approval')->orderBy('id')->get() : [],
            'decisions' => $this->visible($request, $insights->decisions()),
        ];
    }

    public function search(Request $request)
    {
        $q = trim((string) $request->query('q'));
        if (mb_strlen($q) < 2) {
            return ['items' => [], 'parties' => [], 'documents' => []];
        }
        $role = $request->user()->role;
        $sides = array_values(array_filter([$role->can('sales.view') ? 'customer' : null, $role->can('purchases.view') ? 'supplier' : null]));
        $types = array_values(array_filter(array_map(fn ($t) => $role->can($t->module().'.view') ? $t->value : null, DocType::cases())));

        return [
            'items' => Item::where(fn ($w) => $w->where('name', 'ilike', $this->like($q))->orWhere('sku', 'ilike', $this->like($q))->orWhere('barcode', $q))->limit(8)->get(['id', 'name', 'sku']),
            'parties' => Party::whereIn('type', $sides)->where('name', 'ilike', $this->like($q))->limit(8)->get(['id', 'name', 'type']),
            'documents' => Document::whereIn('type', $types)->where('number', 'ilike', $this->like($q))->limit(8)->get(['id', 'number', 'type', 'total', 'status']),
        ];
    }

    /** Hide advice about areas the role cannot open. */
    private function visible(Request $request, array $decisions): array
    {
        $need = ['reorder' => 'purchases.view', 'price' => 'items.edit', 'dead_stock' => 'items.view', 'collect' => 'sales.view', 'expiry' => 'stock.view'];

        $role = $request->user()->role;
        $allowed = array_values(array_filter($decisions, fn ($d) => $role->can($need[$d['kind']])));

        // Reorder and dead-stock amounts are quantity times cost.
        return $role->can('costs.view') ? $allowed
            : array_map(fn ($d) => in_array($d['kind'], ['reorder', 'dead_stock'], true) ? ['value' => 0] + $d : $d, $allowed);
    }
}
