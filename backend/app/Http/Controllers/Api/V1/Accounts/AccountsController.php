<?php

namespace App\Http\Controllers\Api\V1\Accounts;

use App\Http\Controllers\Controller;
use App\Models\Branch;
use App\Models\Expense;
use App\Services\Accounts\AccountsService;
use App\Services\Audit;
use Illuminate\Http\Request;

class AccountsController extends Controller
{
    public function __construct(private AccountsService $accounts) {}

    public static function range(Request $request): array
    {
        $data = $request->validate(['from' => 'nullable|date_format:Y-m-d', 'to' => 'nullable|date_format:Y-m-d']);

        return [$data['from'] ?? now()->startOfMonth()->toDateString(), $data['to'] ?? now()->toDateString()];
    }

    public function overview(Request $request)
    {
        return $this->accounts->overview(...self::range($request));
    }

    public function gst(Request $request)
    {
        return $this->accounts->gst(...self::range($request));
    }

    public function valuation()
    {
        return $this->accounts->valuation();
    }

    public function tally(Request $request)
    {
        [$from, $to] = self::range($request);

        return response($this->accounts->tallyXml($from, $to), 200, [
            'Content-Type' => 'application/xml',
            'Content-Disposition' => "attachment; filename=\"tally-{$from}-{$to}.xml\"",
        ]);
    }

    public function expenses(Request $request)
    {
        return Expense::with('branch:id,name')->orderByDesc('date')->orderByDesc('id')->paginate($this->perPage($request));
    }

    public function saveExpense(Request $request, Audit $audit, ?int $id = null)
    {
        $data = $request->validate([
            'branch_id' => 'required|integer',
            'date' => 'required|date_format:Y-m-d',
            'category' => 'required|string|max:60',
            'vendor' => 'nullable|string|max:190',
            'amount' => 'required|numeric|gt:0|max:999999999',
            'tax_amount' => 'nullable|numeric|min:0|lte:amount',
            'method' => 'required|in:cash,upi,bank,card,cheque',
            'notes' => 'nullable|string|max:500',
        ]);
        Branch::findOrFail($data['branch_id']);
        $data['tax_amount'] ??= 0;
        $expense = $id ? Expense::findOrFail($id) : new Expense;
        $expense->fill($data)->save();
        $audit->log($id ? 'updated' : 'created', "Expense {$expense->category} {$expense->amount}", 'expense', $expense->id);

        return response()->json($expense, $id ? 200 : 201);
    }

    public function deleteExpense(int $id, Audit $audit)
    {
        $expense = Expense::findOrFail($id);
        $expense->delete();
        $audit->log('deleted', "Expense {$expense->category} {$expense->amount}", 'expense', $id);

        return response()->noContent();
    }
}
