<?php

namespace App\Http\Controllers\Api\V1\Payments;

use App\Http\Controllers\Controller;
use App\Http\Requests\Payments\StorePaymentRequest;
use App\Models\Payment;
use App\Services\Payments\PaymentService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class PaymentController extends Controller
{
    public function __construct(private PaymentService $service) {}

    public function index(Request $request)
    {
        $direction = $request->query('direction') === 'out' ? 'out' : 'in';
        Gate::authorize('viewAny', [Payment::class, $direction]);

        return Payment::with('party:id,name')->where('direction', $direction)->orderByDesc('date')->orderByDesc('id')->paginate($this->perPage($request));
    }

    public function show(int $id)
    {
        $payment = Payment::with('party', 'allocations.document:id,number,total,type')->findOrFail($id);
        Gate::authorize('view', $payment);

        return $payment;
    }

    public function store(StorePaymentRequest $request)
    {
        $data = $request->validated();
        Gate::authorize('create', [Payment::class, $data['direction']]);

        return response()->json($this->service->record($data['direction'], $data), 201);
    }

    public function cancel(int $id)
    {
        $payment = Payment::findOrFail($id);
        Gate::authorize('cancel', $payment);

        return $this->service->cancel($payment);
    }
}
