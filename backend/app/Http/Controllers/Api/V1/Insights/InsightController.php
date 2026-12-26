<?php

namespace App\Http\Controllers\Api\V1\Insights;

use App\Exceptions\RuleViolation;
use App\Http\Controllers\Controller;
use App\Models\Branch;
use App\Models\DayClose;
use App\Models\Decision;
use App\Models\Expense;
use App\Models\Mission;
use App\Models\User;
use App\Services\Audit;
use App\Services\Insights\InsightService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class InsightController extends Controller
{
    public function __construct(private InsightService $insights) {}

    public function decisions()
    {
        return $this->insights->decisions();
    }

    public function decide(Request $request)
    {
        $data = $request->validate(['key' => 'required|string|max:80', 'state' => 'required|in:done,dismissed']);
        Decision::updateOrCreate(['key' => $data['key']], ['state' => $data['state'], 'user_id' => $request->user()->id])->touch();

        return response()->noContent();
    }

    public function trust()
    {
        return $this->insights->trustScore();
    }

    public function leaks()
    {
        return $this->insights->leaks();
    }

    public function dayClose(Request $request)
    {
        $data = $request->validate(['branch_id' => 'required|integer', 'date' => 'nullable|date_format:Y-m-d|before_or_equal:today']);
        Branch::findOrFail($data['branch_id']);
        $date = $data['date'] ?? now()->toDateString();

        return $this->expected($data['branch_id'], $date) + [
            'closed' => DayClose::where('branch_id', $data['branch_id'])->whereDate('date', $date)->first(),
            'history' => DayClose::where('branch_id', $data['branch_id'])->orderByDesc('date')->limit(30)->get(),
        ];
    }

    public function closeDay(Request $request, Audit $audit)
    {
        $data = $request->validate(['branch_id' => 'required|integer', 'date' => 'required|date_format:Y-m-d|before_or_equal:today', 'counted_cash' => 'required|numeric|min:0|max:999999999', 'notes' => 'nullable|string|max:500']);
        Branch::findOrFail($data['branch_id']);
        if (DayClose::where('branch_id', $data['branch_id'])->whereDate('date', $data['date'])->exists()) {
            throw new RuleViolation('This day is already closed.');
        }
        $expected = $this->expected($data['branch_id'], $data['date'])['expected_cash'];
        $close = DayClose::create($data + ['expected_cash' => $expected, 'variance' => round($data['counted_cash'] - $expected, 2), 'user_id' => $request->user()->id]);
        $audit->log('day_close', "Day {$data['date']} closed, variance {$close->variance}", 'day_close', $close->id);

        return response()->json($close, 201);
    }

    public function missions()
    {
        return Mission::with('assignee:id,name')->orderByRaw('progress >= target')->orderByRaw('due_date asc nulls last')->limit(200)->get();
    }

    /** Names only: managers assign missions without the right to manage users. */
    public function assignees()
    {
        return User::forCompany($this->companyId())->where('is_active', true)->orderBy('name')->get(['id', 'name']);
    }

    public function saveMission(Request $request, ?int $id = null)
    {
        $data = $request->validate([
            'title' => ($id ? 'sometimes' : 'required').'|string|max:190',
            'assignee_id' => 'nullable|integer',
            'due_date' => 'nullable|date_format:Y-m-d',
            'target' => 'integer|min:1|max:100000',
            'progress' => 'integer|min:0|max:100000',
        ]);
        $mission = $id ? Mission::findOrFail($id) : new Mission;
        // Staff may report progress; only approvers define or reassign missions.
        if (! $request->user()->role->can('approve')) {
            abort_unless($id && array_keys($data) === ['progress'], 403, 'Your role does not allow this.');
        }
        if (! empty($data['assignee_id'])) {
            User::forCompany($this->companyId())->findOrFail($data['assignee_id']);
        }
        $mission->fill($data)->save();

        return response()->json($mission, $id ? 200 : 201);
    }

    /** Cash in the drawer = cash received minus cash paid out that day. */
    private function expected(int $branchId, string $date): array
    {
        // Payments belong to the branch of the document they settle, or of the person who took them.
        $payments = fn (string $direction) => (float) DB::table('payments as p')->join('users as u', 'u.id', '=', 'p.created_by')
            ->where('p.company_id', $this->companyId())->where('u.branch_id', $branchId)->where('p.direction', $direction)
            ->where('p.method', 'cash')->where('p.status', 'posted')->whereDate('p.date', $date)->sum('p.amount');
        $in = $payments('in');
        $out = $payments('out');
        $expense = (float) Expense::where('branch_id', $branchId)->where('method', 'cash')->whereDate('date', $date)->sum('amount');

        return ['date' => $date, 'cash_in' => $in, 'cash_paid' => $out, 'cash_expenses' => $expense, 'expected_cash' => round($in - $out - $expense, 2)];
    }
}
