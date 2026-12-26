<?php

namespace App\Http\Controllers\Api\V1\Payments;

use App\Http\Controllers\Controller;
use App\Models\Payment;
use App\Services\Payments\PaymentService;
use Illuminate\Http\Request;

class PaymentController extends Controller
{
    public function __construct(private PaymentService $service) {}

    public function index(Request $request)
    {
        $direction = $request->query('direction') === 'out' ? 'out' : 'in';
        $this->allow($request, $direction, 'view');

        return Payment::with('party:id,name')->where('direction', $direction)->orderByDesc('date')->orderByDesc('id')->paginate($this->perPage($request));
    }

    public function show(Request $request, int $id)
    {
        $payment = Payment::with('party', 'allocations.document:id,number,total,type')->findOrFail($id);
        $this->allow($request, $payment->direction, 'view');

        return $payment;
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'direction' => 'required|in:in,out',
            'party_id' => 'nullable|integer',
            'amount' => 'required|numeric|min:0.01|max:999999999',
            'method' => 'required|in:cash,upi,bank,card,cheque',
            'date' => 'nullable|date_format:Y-m-d',
            'reference' => 'nullable|string|max:80',
            'notes' => 'nullable|string|max:500',
            'allocations' => 'nullable|array|max:100',
            'allocations.*.document_id' => 'required|integer|distinct',
            'allocations.*.amount' => 'required|numeric|min:0.01',
        ]);
        $this->allow($request, $data['direction'], 'edit');

        return response()->json($this->service->record($data['direction'], $data), 201);
    }

    public function cancel(Request $request, int $id)
    {
        $payment = Payment::findOrFail($id);
        $this->allow($request, $payment->direction, 'edit');

        return $this->service->cancel($payment);
    }

    private function allow(Request $request, string $direction, string $ability): void
    {
        $module = $direction === 'in' ? 'sales' : 'purchases';
        $role = $request->user()->role;
        // Money paid to suppliers gives purchase prices away.
        abort_if($direction === 'out' && ! $role->can('costs.view'), 403, 'Your role does not allow this.');
        abort_unless($role->can("$module.$ability") || $role->can("accounts.$ability"), 403, 'Your role does not allow this.');
    }
}
