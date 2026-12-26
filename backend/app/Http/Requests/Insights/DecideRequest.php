<?php

namespace App\Http\Requests\Insights;

use Illuminate\Foundation\Http\FormRequest;

class DecideRequest extends FormRequest
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'key' => 'required|string|max:80',
            'state' => 'required|in:done,dismissed',
        ];
    }
}
