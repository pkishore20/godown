<?php

namespace App\Http\Requests\Insights;

use Illuminate\Foundation\Http\FormRequest;

class ShowDayCloseRequest extends FormRequest
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'branch_id' => 'required|integer',
            'date' => 'nullable|date_format:Y-m-d|before_or_equal:today',
        ];
    }
}
