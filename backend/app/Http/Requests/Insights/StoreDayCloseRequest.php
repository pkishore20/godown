<?php

namespace App\Http\Requests\Insights;

use Illuminate\Foundation\Http\FormRequest;

class StoreDayCloseRequest extends FormRequest
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'branch_id' => 'required|integer',
            'date' => 'required|date_format:Y-m-d|before_or_equal:today',
            'counted_cash' => 'required|numeric|min:0|max:999999999',
            'notes' => 'nullable|string|max:500',
        ];
    }
}
