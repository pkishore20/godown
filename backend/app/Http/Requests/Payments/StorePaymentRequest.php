<?php

namespace App\Http\Requests\Payments;

use Illuminate\Foundation\Http\FormRequest;

class StorePaymentRequest extends FormRequest
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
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
        ];
    }
}
