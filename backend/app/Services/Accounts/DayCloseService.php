<?php

namespace App\Services\Accounts;

use App\Exceptions\RuleViolationException;
use App\Models\DayClose;
use App\Models\Expense;
use App\Services\AuditService;
use App\Support\Tenant;
use Illuminate\Support\Facades\DB;

/** Counting the cash drawer at the end of a day. */
class DayCloseService
{
    public function __construct(private Tenant $tenant, private AuditService $audit) {}

    /** @return array<string, mixed> */
    public function show(int $branchId, string $date): array
    {
        return $this->expected($branchId, $date) + [
            'closed' => DayClose::where('branch_id', $branchId)->whereDate('date', $date)->first(),
            'history' => DayClose::where('branch_id', $branchId)->orderByDesc('date')->limit(30)->get(),
        ];
    }

    /** @param array{branch_id: int, date: string, counted_cash: float, notes?: ?string} $data */
    public function close(array $data): DayClose
    {
        if (DayClose::where('branch_id', $data['branch_id'])->whereDate('date', $data['date'])->exists()) {
            throw new RuleViolationException('This day is already closed.');
        }
        $expected = $this->expected($data['branch_id'], $data['date'])['expected_cash'];
        $close = DayClose::create($data + ['expected_cash' => $expected, 'variance' => round($data['counted_cash'] - $expected, 2), 'user_id' => auth()->id()]);
        $this->audit->log('day_close', "Day {$data['date']} closed, variance {$close->variance}", 'day_close', $close->id);

        return $close;
    }

    /** Cash in the drawer = cash received minus cash paid out that day. */
    private function expected(int $branchId, string $date): array
    {
        // Payments belong to the branch of the document they settle, or of the person who took them.
        $payments = fn (string $direction) => (float) DB::table('payments as p')->join('users as u', 'u.id', '=', 'p.created_by')
            ->where('p.company_id', $this->tenant->id())->where('u.branch_id', $branchId)->where('p.direction', $direction)
            ->where('p.method', 'cash')->where('p.status', 'posted')->whereDate('p.date', $date)->sum('p.amount');
        $in = $payments('in');
        $out = $payments('out');
        $expense = (float) Expense::where('branch_id', $branchId)->where('method', 'cash')->whereDate('date', $date)->sum('amount');

        return ['date' => $date, 'cash_in' => $in, 'cash_paid' => $out, 'cash_expenses' => $expense, 'expected_cash' => round($in - $out - $expense, 2)];
    }
}
