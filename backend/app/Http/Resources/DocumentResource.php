<?php

namespace App\Http\Resources;

use App\Models\Document;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\DB;

/**
 * One sales or purchase paper with its lines and payments.
 *
 * @property Document $resource
 */
class DocumentResource extends JsonResource
{
    /** meta.picked is keyed by line id; without this Laravel renumbers it from 0. */
    protected $preserveKeys = true;

    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $doc = $this->resource;
        // A purchase paper shows other roles what to receive, not what it cost.
        if (! $doc->type->isSale() && ! $request->user()->role->can('costs.view')) {
            $doc->lines->makeHidden(['price', 'discount_pct', 'taxable', 'tax_amount', 'total']);
            $doc->unsetRelation('allocations');

            return $doc->toArray() + ['payments' => []];
        }

        return $doc->toArray() + [
            'payments' => DB::table('payment_allocations as a')->join('payments as p', 'p.id', '=', 'a.payment_id')
                ->where('a.document_id', $doc->id)->get(['p.number', 'p.date', 'p.method', 'a.amount']),
        ];
    }
}
