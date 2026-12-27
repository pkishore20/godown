<?php

namespace App\Http\Controllers\Api\V1\Insights;

use App\Http\Controllers\Controller;
use App\Http\Requests\Accounts\PeriodRequest;
use App\Models\User;
use App\Services\Insights\ReportService;
use Illuminate\Http\Request;

class ReportController extends Controller
{
    /** key => [title, permission] */
    public const REPORTS = [
        'sales-by-item' => ['Sales by item', 'sales.view'],
        'sales-by-customer' => ['Sales by customer', 'sales.view'],
        'purchases-by-supplier' => ['Purchases by supplier', 'purchases.view'],
        'day-book' => ['Day book', 'accounts.view'],
        'stock-summary' => ['Stock summary', 'stock.view'],
        'stock-movement' => ['Stock movement', 'stock.view'],
        'low-stock' => ['Low stock', 'stock.view'],
        'receivables-ageing' => ['Receivables ageing', 'sales.view'],
        'payables-ageing' => ['Payables ageing', 'purchases.view'],
    ];

    /** Reports that are nothing but purchase money. */
    private const COST_REPORTS = ['purchases-by-supplier', 'payables-ageing'];

    public function index(Request $request)
    {
        return collect(self::allowed($request->user()))->map(fn ($k) => ['key' => $k, 'title' => self::REPORTS[$k][0]])->values();
    }

    public function show(PeriodRequest $request, string $report, ReportService $reports)
    {
        self::authorizeReport($request->user(), $report);
        [$from, $to] = $request->period();
        $rows = self::rows($request->user(), $reports, $report, $from, $to);

        if ($this->wantsFile($request, 'reports')) {
            return $this->file($report, $rows);
        }

        return ['title' => self::REPORTS[$report][0], 'from' => $from, 'to' => $to, 'rows' => $rows];
    }

    /** @return list<string> */
    public static function allowed(User $user): array
    {
        return array_values(array_filter(array_keys(self::REPORTS), fn ($k) => $user->allows(self::REPORTS[$k][1])
            && ($user->allows('costs.view') || ! in_array($k, self::COST_REPORTS, true))));
    }

    public static function authorizeReport(User $user, string $report): void
    {
        abort_unless(isset(self::REPORTS[$report]), 404);
        abort_unless(in_array($report, self::allowed($user), true), 403, 'Your role does not allow this.');
    }

    /** @return list<object> */
    public static function rows(User $user, ReportService $reports, string $report, string $from, string $to): array
    {
        $rows = $reports->run($report, $from, $to);
        if ($report === 'stock-summary' && ! $user->allows('costs.view')) {
            foreach ($rows as $row) {
                unset($row->value);
            }
        }

        // The day book lists purchases and money paid out among everything else.
        if ($report === 'day-book' && ! $user->allows('costs.view')) {
            $rows = array_values(array_filter($rows, fn ($r) => ! in_array($r->type, ['bill', 'debit_note', 'purchase_order', 'goods_receipt', 'payment_out'], true)));
        }

        return $rows;
    }
}
