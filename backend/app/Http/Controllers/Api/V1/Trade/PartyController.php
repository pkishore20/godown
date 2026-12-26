<?php

namespace App\Http\Controllers\Api\V1\Trade;

use App\Http\Controllers\Controller;
use App\Models\Party;
use App\Models\PriceList;
use Illuminate\Http\Request;

class PartyController extends Controller
{
    public function index(Request $request)
    {
        $type = $request->query('type') === 'supplier' ? 'supplier' : 'customer';
        $this->authorizeSide($request, $type, 'view');

        $parties = Party::where('type', $type)
            ->select('parties.*')->selectRaw(Party::DUE_SQL.' as due')
            ->when($request->query('q'), fn ($q, $t) => $q->where(fn ($w) => $w->where('name', 'ilike', $this->like($t))->orWhere('phone', 'ilike', $this->like($t))))
            ->orderBy('name')->paginate($this->perPage($request));

        if ($this->hidesDues($request, $type)) {
            $parties->getCollection()->each->makeHidden(['due', 'opening_balance']);
        }

        return $parties;
    }

    public function show(Request $request, int $id)
    {
        $party = Party::findOrFail($id);
        $this->authorizeSide($request, $party->type, 'view');

        if ($this->hidesDues($request, $party->type)) {
            return $party->makeHidden('opening_balance')->toArray() + [
                'documents' => $party->documents()->orderByDesc('date')->orderByDesc('id')->limit(100)->get(),
                'payments' => [],
            ];
        }

        return $party->toArray() + [
            'due' => $party->due(),
            'documents' => $party->documents()->orderByDesc('date')->orderByDesc('id')->limit(100)->get(),
            'payments' => $party->payments()->orderByDesc('date')->orderByDesc('id')->limit(100)->get(),
        ];
    }

    public function save(Request $request, ?int $id = null)
    {
        $data = $request->validate([
            'type' => ($id ? 'sometimes' : 'required').'|in:customer,supplier',
            'name' => ($id ? 'sometimes' : 'required').'|string|max:190',
            'gstin' => ['nullable', 'regex:/^[0-9]{2}[A-Z0-9]{13}$/'],
            'state_code' => 'nullable|digits:2',
            'phone' => 'nullable|string|max:20',
            'email' => 'nullable|email|max:190',
            'address' => 'nullable|string|max:500',
            'credit_limit' => 'numeric|min:0|max:999999999',
            'payment_terms_days' => 'integer|min:0|max:365',
            'price_list_id' => 'nullable|integer',
            'opening_balance' => 'numeric|min:-999999999|max:999999999',
            'is_active' => 'boolean',
        ]);
        $party = $id ? Party::findOrFail($id) : new Party;
        $this->authorizeSide($request, $party->type ?? $data['type'], 'edit');
        if ($id) {
            unset($data['type']);
        }
        if (! empty($data['price_list_id'])) {
            PriceList::findOrFail($data['price_list_id']);
        }
        if (empty($data['state_code']) && ! empty($data['gstin'])) {
            $data['state_code'] = substr($data['gstin'], 0, 2);
        }
        $party->fill($data)->save();

        return response()->json($party, $id ? 200 : 201);
    }

    /** What is owed to a supplier adds up to purchase prices. */
    private function hidesDues(Request $request, string $type): bool
    {
        return $type === 'supplier' && ! $request->user()->role->can('costs.view');
    }

    private function authorizeSide(Request $request, string $type, string $ability): void
    {
        $module = $type === 'customer' ? 'sales' : 'purchases';
        abort_unless($request->user()->role->can("$module.$ability"), 403, 'Your role does not allow this.');
    }
}
