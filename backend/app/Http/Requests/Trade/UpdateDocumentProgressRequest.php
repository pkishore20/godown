<?php

namespace App\Http\Requests\Trade;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateDocumentProgressRequest extends FormRequest
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'status' => ['nullable', Rule::in(['accepted', 'declined'])],
            'picked' => 'nullable|array|max:200',
            'picked.*' => 'numeric|min:0',
            'packed' => 'nullable|boolean',
        ];
    }
}
