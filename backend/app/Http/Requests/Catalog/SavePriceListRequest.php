<?php

namespace App\Http\Requests\Catalog;

use App\Support\Tenant;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SavePriceListRequest extends FormRequest
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        $id = $this->route('id');

        return [
            'name' => ['required', 'string', 'max:80', Rule::unique('price_lists')->where('company_id', app(Tenant::class)->id())->ignore($id)],
            'prices' => 'array|max:2000',
            'prices.*.item_id' => 'required|integer|distinct',
            'prices.*.price' => 'required|numeric|min:0|max:99999999',
        ];
    }
}
