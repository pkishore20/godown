<?php

namespace App\Http\Resources;

use App\Models\Party;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A customer or supplier with their latest papers and payments.
 *
 * @property Party $resource
 */
class PartyResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $party = $this->resource;
        $documents = $party->documents()->orderByDesc('date')->orderByDesc('id')->limit(100)->get();

        if (Party::hidesDues($party->type, $request->user())) {
            return $party->makeHidden('opening_balance')->toArray() + ['documents' => $documents, 'payments' => []];
        }

        return $party->toArray() + [
            'due' => $party->due(),
            'documents' => $documents,
            'payments' => $party->payments()->orderByDesc('date')->orderByDesc('id')->limit(100)->get(),
        ];
    }
}
