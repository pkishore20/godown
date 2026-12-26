<?php

namespace App\Http\Requests\Stock;

use App\Support\Tenant;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SaveWarehouseRequest extends FormRequest
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        $id = $this->route('id');

        return [
            'name' => 'required|string|max:120',
            'code' => ['required', 'string', 'max:10', Rule::unique('warehouses')->where('company_id', app(Tenant::class)->id())->ignore($id)],
            'branch_id' => 'required|integer',
            'is_active' => 'boolean',
        ];
    }
}
