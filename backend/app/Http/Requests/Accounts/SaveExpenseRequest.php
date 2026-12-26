<?php

namespace App\Http\Requests\Accounts;

use Illuminate\Foundation\Http\FormRequest;

class SaveExpenseRequest extends FormRequest
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'branch_id' => 'required|integer',
            'date' => 'required|date_format:Y-m-d',
            'category' => 'required|string|max:60',
            'vendor' => 'nullable|string|max:190',
            'amount' => 'required|numeric|gt:0|max:999999999',
            'tax_amount' => 'nullable|numeric|min:0|lte:amount',
            'method' => 'required|in:cash,upi,bank,card,cheque',
            'notes' => 'nullable|string|max:500',
        ];
    }
}
