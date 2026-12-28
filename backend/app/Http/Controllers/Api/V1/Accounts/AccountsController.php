<?php

namespace App\Http\Controllers\Api\V1\Accounts;

use App\Http\Controllers\Controller;
use App\Http\Requests\Accounts\PeriodRequest;
use App\Http\Requests\Accounts\SaveExpenseRequest;
use App\Models\Branch;
use App\Models\Expense;
use App\Models\Party;
use App\Services\Accounts\AccountsService;
use App\Services\AuditService;
use Illuminate\Http\Request;

class AccountsController extends Controller
{
    public function __construct(private AccountsService $accounts) {}

    public function overview(PeriodRequest $request)
    {
        $figures = $this->accounts->overview(...$request->period());
        // What was bought, what it cost and what was earned on it stay with those who may see costs.
        if (! $request->user()->allows('costs.view')) {
            foreach (['purchases', 'cost_of_goods', 'gross_profit', 'net_profit', 'payable', 'paid_out'] as $key) {
                $figures[$key] = null;
            }
        }

        return $figures;
    }

    public function gst(PeriodRequest $request)
    {
        // The return sets tax on purchases against tax on sales.
        $this->need($request, 'costs.view');

        return $this->accounts->gst(...$request->period());
    }

    public function valuation(Request $request)
    {
        $this->need($request, 'costs.view');

        return $this->accounts->valuation();
    }

    public function tally(PeriodRequest $request)
    {
        $this->need($request, 'accounts.export');
        $this->need($request, 'costs.view');
        [$from, $to] = $request->period();

        return response($this->accounts->tallyXml($from, $to), 200, [
            'Content-Type' => 'application/xml',
            'Content-Disposition' => "attachment; filename=\"tally-{$from}-{$to}.xml\"",
        ]);
    }

    public function expenses(Request $request)
    {
        $query = Expense::with('branch:id,name')
            ->when($request->query('q'), fn ($q, $t) => $q->where(fn ($w) => $w->whereLike('category', $this->like($t))->orWhereLike('vendor', $this->like($t))))
            ->orderByDesc('date')->orderByDesc('id');
        $this->sorted($query, $request, ['date' => 'date', 'category' => 'category', 'vendor' => 'vendor', 'method' => 'method', 'amount' => 'amount']);
        if ($this->wantsFile($request, 'accounts')) {
            return $this->file('expenses', $query->lazy()->map(fn (Expense $e) => [
                'date' => $e->toArray()['date'], 'category' => $e->category, 'paid_to' => $e->vendor, 'method' => $e->method, 'amount' => $e->amount,
            ]));
        }

        return $query->paginate($this->perPage($request));
    }

    public function saveExpense(SaveExpenseRequest $request, AuditService $audit, ?int $id = null)
    {
        $data = $request->validated();
        Branch::findOrFail($data['branch_id']);
        $data['tax_amount'] ??= 0;
        $expense = $id ? Expense::findOrFail($id) : new Expense;
        $before = $expense->getRawOriginal();
        $expense->fill($data)->save();
        $audit->log($id ? 'updated' : 'created', "Expense {$expense->category} {$expense->amount}", 'expense', $expense->id, $id ? $audit->diff($expense, $before) : []);

        return response()->json($expense, $id ? 200 : 201);
    }

    public function deleteExpense(int $id, AuditService $audit)
    {
        $expense = Expense::findOrFail($id);
        $expense->delete();
        $audit->log('deleted', "Expense {$expense->category} {$expense->amount}", 'expense', $id);
        $vendor = $expense->vendor ? Party::where('type', 'supplier')->whereRaw('lower(name) = ?', [mb_strtolower($expense->vendor)])->first() : null;
        if ($vendor) {
            $audit->log('expense_deleted', "Expense {$expense->category} deleted", 'party', $vendor->id);
        }

        return response()->noContent();
    }
}
