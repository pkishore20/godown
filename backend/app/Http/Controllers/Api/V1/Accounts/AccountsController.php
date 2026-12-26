<?php

namespace App\Http\Controllers\Api\V1\Accounts;

use App\Http\Controllers\Controller;
use App\Http\Requests\Accounts\PeriodRequest;
use App\Http\Requests\Accounts\SaveExpenseRequest;
use App\Models\Branch;
use App\Models\Expense;
use App\Services\Accounts\AccountsService;
use App\Services\AuditService;
use Illuminate\Http\Request;

class AccountsController extends Controller
{
    public function __construct(private AccountsService $accounts) {}

    public function overview(PeriodRequest $request)
    {
        return $this->accounts->overview(...$request->period());
    }

    public function gst(PeriodRequest $request)
    {
        return $this->accounts->gst(...$request->period());
    }

    public function valuation()
    {
        return $this->accounts->valuation();
    }

    public function tally(PeriodRequest $request)
    {
        [$from, $to] = $request->period();

        return response($this->accounts->tallyXml($from, $to), 200, [
            'Content-Type' => 'application/xml',
            'Content-Disposition' => "attachment; filename=\"tally-{$from}-{$to}.xml\"",
        ]);
    }

    public function expenses(Request $request)
    {
        return Expense::with('branch:id,name')->orderByDesc('date')->orderByDesc('id')->paginate($this->perPage($request));
    }

    public function saveExpense(SaveExpenseRequest $request, AuditService $audit, ?int $id = null)
    {
        $data = $request->validated();
        Branch::findOrFail($data['branch_id']);
        $data['tax_amount'] ??= 0;
        $expense = $id ? Expense::findOrFail($id) : new Expense;
        $expense->fill($data)->save();
        $audit->log($id ? 'updated' : 'created', "Expense {$expense->category} {$expense->amount}", 'expense', $expense->id);

        return response()->json($expense, $id ? 200 : 201);
    }

    public function deleteExpense(int $id, AuditService $audit)
    {
        $expense = Expense::findOrFail($id);
        $expense->delete();
        $audit->log('deleted', "Expense {$expense->category} {$expense->amount}", 'expense', $id);

        return response()->noContent();
    }
}
