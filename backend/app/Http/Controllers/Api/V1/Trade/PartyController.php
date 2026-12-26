<?php

namespace App\Http\Controllers\Api\V1\Trade;

use App\Http\Controllers\Controller;
use App\Http\Requests\Trade\SavePartyRequest;
use App\Http\Resources\PartyResource;
use App\Models\Party;
use App\Models\PriceList;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class PartyController extends Controller
{
    public function index(Request $request)
    {
        $type = $request->query('type') === 'supplier' ? 'supplier' : 'customer';
        Gate::authorize('viewAny', [Party::class, $type]);

        $parties = Party::where('type', $type)
            ->select('parties.*')->selectRaw(Party::DUE_SQL.' as due')
            ->when($request->query('q'), fn ($q, $t) => $q->where(fn ($w) => $w->where('name', 'ilike', $this->like($t))->orWhere('phone', 'ilike', $this->like($t))))
            ->orderBy('name')->paginate($this->perPage($request));

        if (Party::hidesDues($type, $request->user())) {
            $parties->getCollection()->each->makeHidden(['due', 'opening_balance']);
        }

        return $parties;
    }

    public function show(int $id)
    {
        $party = Party::findOrFail($id);
        Gate::authorize('view', $party);

        return new PartyResource($party);
    }

    public function save(SavePartyRequest $request, ?int $id = null)
    {
        $data = $request->validated();
        $party = $id ? Party::findOrFail($id) : new Party;
        $id ? Gate::authorize('update', $party) : Gate::authorize('create', [Party::class, $data['type']]);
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
}
