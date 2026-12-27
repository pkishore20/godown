<?php

namespace App\Http\Controllers\Api\V1\Payments;

use App\Http\Controllers\Controller;
use App\Http\Requests\Payments\StorePaymentRequest;
use App\Models\Party;
use App\Models\Payment;
use App\Services\Payments\PaymentService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class PaymentController extends Controller
{
    public function __construct(private PaymentService $service) {}

    public function index(Request $request)
    {
        $query = $this->sorted($this->filtered($request)->with('party:id,name')->orderByDesc('date')->orderByDesc('id'), $request, [
            'number' => 'number', 'date' => 'date', 'method' => 'method', 'status' => 'status', 'amount' => 'amount',
            'party' => Party::select('name')->whereColumn('parties.id', 'payments.party_id'),
        ]);

        if ($this->wantsFile($request)) {
            $this->needSide($request, 'export');

            return $this->file('payments', $query->lazy()->map(fn (Payment $p) => [
                'number' => $p->number, 'date' => $p->toArray()['date'], 'name' => $p->party?->name, 'method' => $p->method,
                'reference' => $p->reference, 'status' => $p->status, 'amount' => $p->amount,
            ]));
        }

        return $query->paginate($this->perPage($request));
    }

    public function summary(Request $request)
    {
        $this->needSide($request, 'analytics');
        $query = $this->filtered($request);
        $posted = (clone $query)->where('status', 'posted');

        return [
            'count' => $query->count(),
            'total' => round((float) (clone $posted)->sum('amount'), 2),
            'cash' => round((float) (clone $posted)->where('method', 'cash')->sum('amount'), 2),
            'other' => round((float) $posted->where('method', '!=', 'cash')->sum('amount'), 2),
        ];
    }

    /** Money in is sales', money out purchases'; accounts may handle both. */
    private function needSide(Request $request, string $action): void
    {
        $module = $request->query('direction') === 'out' ? 'purchases' : 'sales';
        abort_unless($request->user()->allows("$module.$action") || $request->user()->allows("accounts.$action"), 403, 'Your role does not allow this.');
    }

    /** @return Builder<Payment> */
    private function filtered(Request $request): Builder
    {
        $direction = $request->query('direction') === 'out' ? 'out' : 'in';
        Gate::authorize('viewAny', [Payment::class, $direction]);

        return $this->period(Payment::where('direction', $direction), $request)
            ->when($request->query('method'), fn ($q, $m) => $q->where('method', $m))
            ->when($request->query('status'), fn ($q, $s) => $q->where('status', $s))
            ->when($request->query('party_id'), fn ($q, $p) => $q->where('party_id', (int) $p))
            ->when($request->query('q'), fn ($q, $t) => $q->where(fn ($w) => $w->whereLike('number', $this->like($t))
                ->orWhereHas('party', fn ($p) => $p->whereLike('name', $this->like($t)))));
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
