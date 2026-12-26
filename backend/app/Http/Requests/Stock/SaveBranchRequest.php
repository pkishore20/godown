<?php

namespace App\Http\Requests\Stock;

use App\Support\Tenant;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SaveBranchRequest extends FormRequest
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        $id = $this->route('id');

        return [
            'name' => 'required|string|max:120',
            'code' => ['required', 'string', 'max:10', Rule::unique('branches')->where('company_id', app(Tenant::class)->id())->ignore($id)],
            'address' => 'nullable|string|max:500',
        ];
    }
}
