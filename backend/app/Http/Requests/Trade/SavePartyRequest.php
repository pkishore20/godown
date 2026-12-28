<?php

namespace App\Http\Requests\Trade;

use Illuminate\Foundation\Http\FormRequest;

class SavePartyRequest extends FormRequest
{
    protected function prepareForValidation(): void
    {
        foreach (['gstin', 'pan_number', 'ifsc_code'] as $key) {
            if (is_string($value = $this->input($key))) {
                $this->merge([$key => strtoupper(trim($value))]);
            }
        }
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'ifsc_code.regex' => 'The IFSC code must have 11 characters: 4 letters (the bank), the digit 0, then 6 letters or digits, like SBIN0001234.',
        ];
    }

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
            'pan_number' => ['nullable', 'regex:/^[A-Z]{5}[0-9]{4}[A-Z]$/'],
            'bank_name' => 'nullable|string|max:120',
            'bank_branch' => 'nullable|string|max:120',
            'account_number' => ['nullable', 'regex:/^[A-Za-z0-9]{5,30}$/'],
            'ifsc_code' => ['nullable', 'regex:/^[A-Z]{4}0[A-Z0-9]{6}$/'],
            'address' => 'nullable|string|max:500',
            'city' => 'nullable|string|max:80',
            'pin_code' => 'nullable|digits:6',
            'shipping_address' => 'nullable|string|max:500',
            'shipping_city' => 'nullable|string|max:80',
            'shipping_state_code' => 'nullable|digits:2',
            'shipping_pin_code' => 'nullable|digits:6',
            'credit_limit' => 'numeric|min:0|max:999999999',
            'payment_terms_days' => 'integer|min:0|max:365',
            'price_list_id' => 'nullable|integer',
            'opening_balance' => 'numeric|min:-999999999|max:999999999',
            'is_active' => 'boolean',
        ];
    }
}
