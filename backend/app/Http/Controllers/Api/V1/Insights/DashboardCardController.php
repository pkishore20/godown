<?php

namespace App\Http\Controllers\Api\V1\Insights;

use App\Http\Controllers\Controller;
use App\Models\Document;
use App\Models\Expense;
use App\Models\Item;
use App\Models\Party;
use App\Models\Payment;
use App\Models\StockMovement;
use App\Models\User;
use Carbon\CarbonPeriod;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/** The figures behind the home screen, each for the period asked for. */
class DashboardCardController extends Controller
{
    /** key => [title, permissions needed, page it opens, is money] */
    private const CARDS = [
        'sales' => ['Sales', ['sales.view'], '/sales/invoice', true],
        'invoices' => ['Invoices raised', ['sales.view'], '/sales/invoice', false],
        'sales-orders' => ['Sales orders', ['sales.view'], '/sales/sales_order', true],
        'quotations' => ['Quotations', ['sales.view'], '/sales/quotation', true],
        'challans' => ['Delivery challans', ['sales.view'], '/sales/delivery_challan', false],
        'sales-returns' => ['Sales returns', ['sales.view'], '/sales/credit_note', true],
        'payments-in' => ['Payments received', ['sales.view'], '/sales/payments', true],
        'purchases' => ['Purchases', ['purchases.view', 'costs.view'], '/purchases/bill', true],
        'bills' => ['Bills entered', ['purchases.view'], '/purchases/bill', false],
        'purchase-orders' => ['Purchase orders', ['purchases.view'], '/purchases/purchase_order', false],
        'goods-receipts' => ['Goods receipts', ['purchases.view'], '/purchases/goods_receipt', false],
        'purchase-returns' => ['Purchase returns', ['purchases.view'], '/purchases/debit_note', false],
        'payments-out' => ['Payments made', ['purchases.view', 'costs.view'], '/purchases/payments', true],
        'expenses' => ['Expenses', ['accounts.view'], '/accounts/expenses', true],
        'gst' => ['GST on sales', ['accounts.view'], '/accounts/gst', true],
        'stock-in' => ['Units in', ['stock.view'], '/stock', false],
        'stock-out' => ['Units out', ['stock.view'], '/stock', false],
        'damaged' => ['Units damaged', ['stock.view'], '/stock/transfers', false],
        'damage-value' => ['Damage at cost', ['stock.view', 'costs.view'], '/stock/transfers', true],
        'new-items' => ['New items', ['items.view'], '/items', false],
        'new-customers' => ['New customers', ['sales.view'], '/directory/customers', false],
        'new-vendors' => ['New vendors', ['purchases.view'], '/directory/vendors', false],
    ];

    private const DOCUMENTS = [
        'sales' => 'invoice', 'invoices' => 'invoice', 'sales-orders' => 'sales_order', 'quotations' => 'quotation',
        'challans' => 'delivery_challan', 'sales-returns' => 'credit_note', 'purchases' => 'bill', 'bills' => 'bill',
        'purchase-orders' => 'purchase_order', 'goods-receipts' => 'goods_receipt', 'purchase-returns' => 'debit_note', 'gst' => 'invoice',
    ];

    public function index(Request $request)
    {
        return collect(self::CARDS)->filter(fn ($c) => $this->allowed($request->user(), $c[1]))
            ->map(fn ($c, $key) => ['key' => $key, 'title' => $c[0], 'link' => $c[2], 'money' => $c[3]])->values();
    }

    public function show(Request $request, string $card)
    {
        abort_unless(isset(self::CARDS[$card]), 404);
        abort_unless($this->allowed($request->user(), self::CARDS[$card][1]), 403, 'Your role does not allow this.');
        $data = $request->validate(['from' => 'required|date_format:Y-m-d', 'to' => 'required|date_format:Y-m-d|after_or_equal:from', 'by' => 'nullable|in:day,month']);
        $from = Carbon::parse($data['from'])->startOfDay();
        $to = Carbon::parse($data['to'])->endOfDay();
        $monthly = ($data['by'] ?? 'day') === 'month';
        abort_if($from->diffInDays($to) > ($monthly ? 367 : 62), 422, $monthly ? 'Pick at most a year.' : 'Pick at most two months.');

        [$query, $at, $value] = $this->source($card, $from, $to);
        // Added up by the database: a year of records is too many to load one by one.
        $days = DB::query()->fromSub($query, 'r')
            ->selectRaw("date({$at}) as day, count(*) as records, ".($value ? "sum({$value})" : 'count(*)').' as total')
            ->groupByRaw("date({$at})")->get();
        $length = $monthly ? 7 : 10;
        $sums = $days->groupBy(fn ($row) => substr((string) $row->day, 0, $length));
        $period = $monthly ? CarbonPeriod::create($from->copy()->startOfMonth(), '1 month', $to) : CarbonPeriod::create($from, $to->copy()->startOfDay());
        $series = collect($period)->map(function ($day) use ($sums, $length) {
            $date = substr($day->toDateString(), 0, $length);

            return ['date' => $date, 'value' => round((float) ($sums->get($date)?->sum('total') ?? 0), 2)];
        })->values();

        return ['value' => round((float) $series->sum('value'), 2), 'records' => (int) $days->sum('records'), 'series' => $series];
    }

    /** @return array{0: Builder<*>, 1: string, 2: ?string} the records, their date column, and what to add up (null counts them) */
    private function source(string $card, Carbon $from, Carbon $to): array
    {
        $money = self::CARDS[$card][3];
        $days = [$from->toDateString(), $to->toDateString()];
        if (isset(self::DOCUMENTS[$card])) {
            $query = Document::where('type', self::DOCUMENTS[$card])->whereNotIn('status', ['cancelled', 'rejected'])->whereBetween('date', $days);
            if ($card === 'gst') {
                $query->select('*')->selectRaw('cgst + sgst + igst as gst');
            }

            return [$query, 'date', $card === 'gst' ? 'gst' : ($money ? 'total' : null)];
        }

        return match ($card) {
            'payments-in', 'payments-out' => [Payment::where('direction', $card === 'payments-in' ? 'in' : 'out')->where('status', 'posted')->whereBetween('date', $days), 'date', 'amount'],
            'expenses' => [Expense::whereBetween('date', $days), 'date', 'amount'],
            // A transfer moves stock between warehouses; nothing enters or leaves.
            'stock-in', 'stock-out' => [StockMovement::where('qty', $card === 'stock-in' ? '>' : '<', 0)->whereNotIn('reason', ['transfer_in', 'transfer_out'])
                ->whereBetween('created_at', [$from, $to])->select('*')->selectRaw('abs(qty) as moved'), 'created_at', 'moved'],
            // Damage is written off by an adjustment whose reason says so.
            'damaged', 'damage-value' => [StockMovement::where('reason', 'adjustment')->where('qty', '<', 0)->whereLike('note', '%damag%')
                ->whereBetween('created_at', [$from, $to])->select('*')->selectRaw('abs(qty) as moved, abs(qty) * unit_cost as lost'), 'created_at', $card === 'damaged' ? 'moved' : 'lost'],
            'new-items' => [Item::whereBetween('created_at', [$from, $to]), 'created_at', null],
            default => [Party::where('type', $card === 'new-customers' ? 'customer' : 'supplier')->whereBetween('created_at', [$from, $to]), 'created_at', null],
        };
    }

    /** @param  list<string>  $needed */
    private function allowed(User $user, array $needed): bool
    {
        // A card is a figure from its module: that module's analytics.
        $needed[] = explode('.', $needed[0])[0].'.analytics';
        foreach ($needed as $permission) {
            if (! $user->allows($permission)) {
                return false;
            }
        }

        return true;
    }
}
