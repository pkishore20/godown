<?php

namespace App\Http\Requests\Trade;

use Illuminate\Foundation\Http\FormRequest;

class SavePartyRequest extends FormRequest
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        $id = $this->route('id');

        return [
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
        ];
    }
}
