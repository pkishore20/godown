<?php

namespace App\Http\Controllers\Api\V1\Trade;

use App\Http\Controllers\Controller;
use App\Http\Requests\Trade\SavePartyRequest;
use App\Http\Resources\PartyResource;
use App\Models\Party;
use App\Models\PriceList;
use App\Services\AuditService;
use App\Services\Insights\PartyActivity;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class PartyController extends Controller
{
    public function index(Request $request)
    {
        $type = $request->query('type') === 'supplier' ? 'supplier' : 'customer';
        Gate::authorize('viewAny', [Party::class, $type]);

        $query = Party::where('type', $type)
            ->select('parties.*')->selectRaw(Party::DUE_SQL.' as due')
            ->when($request->query('q'), fn ($q, $t) => $q->where(fn ($w) => $w->whereLike('name', $this->like($t))->orWhereLike('phone', $this->like($t))->orWhereLike('code', $this->like($t))))
            ->orderBy('name');
        $hidden = Party::hidesDues($type, $request->user()) ? ['due', 'opening_balance'] : [];
        // Sorting by an amount that is hidden would still give its order away.
        $this->sorted($query, $request, ['code' => 'code', 'name' => 'name', 'phone' => 'phone', 'gstin' => 'gstin'] + ($hidden ? [] : ['due' => 'due']));

        if ($this->wantsFile($request, $type === 'customer' ? 'sales' : 'purchases')) {
            $id = $type === 'supplier' ? 'vendor' : 'customer';

            return $this->file("{$id}s", $query->lazy()->map(function (Party $p) use ($id) {
                $row = $p->toArray();

                $columns = [
                    "{$id}_id" => 'code', 'name' => 'name', 'mobile_number' => 'phone', 'email_address' => 'email', 'gstin' => 'gstin', 'pan_number' => 'pan_number',
                    'bank_name' => 'bank_name', 'bank_branch' => 'bank_branch', 'account_number' => 'account_number', 'ifsc_code' => 'ifsc_code',
                    'billing_address' => 'address', 'billing_city' => 'city', 'billing_state_code' => 'state_code', 'billing_pin_code' => 'pin_code',
                    'shipping_address' => 'shipping_address', 'shipping_city' => 'shipping_city', 'shipping_state_code' => 'shipping_state_code', 'shipping_pin_code' => 'shipping_pin_code',
                ];

                return array_map(fn (string $from) => $row[$from] ?? null, $columns);
            }));
        }

        $parties = $query->paginate($this->perPage($request));

        $parties->getCollection()->each->makeHidden($hidden);

        return $parties;
    }

    public function show(int $id)
    {
        $party = Party::findOrFail($id);
        Gate::authorize('view', $party);

        return new PartyResource($party);
    }

    public function activity(Request $request, int $id, PartyActivity $activity)
    {
        $party = Party::findOrFail($id);
        Gate::authorize('view', $party);
        $this->need($request, ($party->type === 'customer' ? 'sales' : 'purchases').'.activity');

        return $activity->for($party, $request->user());
    }

    public function save(SavePartyRequest $request, AuditService $audit, ?int $id = null)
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
        $before = $party->getRawOriginal();
        $party->fill($data)->save();
        $audit->log($id ? 'updated' : 'created', ucfirst($party->type)." {$party->name}", 'party', $party->id, $id ? $audit->diff($party, $before) : []);

        return response()->json($party, $id ? 200 : 201);
    }
}
