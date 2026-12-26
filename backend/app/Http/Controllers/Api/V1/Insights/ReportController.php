<?php

namespace App\Http\Controllers\Api\V1\Insights;

use App\Http\Controllers\Controller;
use App\Http\Requests\Accounts\PeriodRequest;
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
        return collect(self::REPORTS)->filter(fn ($r, $k) => $request->user()->role->can($r[1]) && $this->costAllowed($request, $k))->map(fn ($r, $k) => ['key' => $k, 'title' => $r[0]])->values();
    }

    public function show(PeriodRequest $request, string $report, ReportService $reports)
    {
        [$title, $permission] = self::REPORTS[$report] ?? abort(404);
        abort_unless($request->user()->role->can($permission) && $this->costAllowed($request, $report), 403, 'Your role does not allow this.');
        [$from, $to] = $request->period();
        $rows = $reports->run($report, $from, $to);
        if ($report === 'stock-summary' && ! $request->user()->role->can('costs.view')) {
            foreach ($rows as $row) {
                unset($row->value);
            }
        }

        if ($request->query('format') === 'csv') {
            return response()->streamDownload(function () use ($rows) {
                $out = fopen('php://output', 'w');
                if ($rows) {
                    fputcsv($out, array_keys((array) $rows[0]), escape: '');
                }
                foreach ($rows as $row) {
                    // Neutralise spreadsheet formula injection from free-text fields.
                    fputcsv($out, array_map(fn ($v) => is_string($v) && ! is_numeric($v) && preg_match('/^[=+\-@\t\r]/', $v) ? "'".$v : $v, (array) $row), escape: '');
                }
            }, "{$report}.csv", ['Content-Type' => 'text/csv']);
        }

        return ['title' => $title, 'from' => $from, 'to' => $to, 'rows' => $rows];
    }

    private function costAllowed(Request $request, string $report): bool
    {
        return $request->user()->role->can('costs.view') || ! in_array($report, self::COST_REPORTS, true);
    }
}
