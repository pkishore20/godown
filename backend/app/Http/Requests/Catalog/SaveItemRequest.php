<?php

namespace App\Http\Requests\Catalog;

use App\Support\Tenant;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SaveItemRequest extends FormRequest
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        $id = $this->route('id');
        $unique = fn (string $col) => Rule::unique('items', $col)->where('company_id', app(Tenant::class)->id())->ignore($id);
        $req = $id ? 'sometimes' : 'required';

        return [
            'sku' => [$req, 'string', 'max:40', $unique('sku')],
            'name' => [$req, 'string', 'max:255'],
            'category' => 'nullable|string|max:80',
            'unit' => 'sometimes|required|string|max:15',
            'hsn' => 'nullable|string|max:10',
            'tax_rate' => 'sometimes|numeric|min:0|max:50',
            'sale_price' => 'sometimes|numeric|min:0|max:99999999',
            'purchase_price' => 'sometimes|numeric|min:0|max:99999999',
            'reorder_level' => 'sometimes|numeric|min:0|max:99999999',
            'reorder_qty' => 'sometimes|numeric|min:0|max:99999999',
            'barcode' => ['nullable', 'string', 'max:40', $unique('barcode')],
            'track_batch' => 'sometimes|boolean',
            'is_kit' => 'sometimes|boolean',
            'is_active' => 'sometimes|boolean',
            'units' => 'sometimes|array|max:10',
            'units.*.unit' => 'required|string|max:15|distinct',
            'units.*.factor' => 'required|numeric|min:0.001|max:1000000',
            'components' => 'sometimes|array|max:50',
            'components.*.item_id' => 'required|integer|distinct',
            'components.*.qty' => 'required|numeric|min:0.001|max:1000000',
        ];
    }
}
