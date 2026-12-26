<?php

namespace App\Http\Requests\Stock;

use Illuminate\Foundation\Http\FormRequest;

class StoreStockOrderRequest extends FormRequest
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'type' => 'required|in:transfer,adjustment,count,opening',
            'warehouse_id' => 'required|integer',
            'to_warehouse_id' => 'required_if:type,transfer|integer',
            'reason' => 'required_if:type,adjustment|nullable|string|max:255',
            'lines' => 'required|array|min:1|max:500',
            'lines.*.item_id' => 'required|integer',
            'lines.*.batch_id' => 'nullable|integer',
            'lines.*.batch_no' => 'nullable|string|max:40',
            'lines.*.expiry_date' => 'nullable|date',
            // A count is what is on the shelf, so it cannot be negative.
            'lines.*.qty' => 'required|numeric|max:99999999|min:'.($this->input('type') === 'count' ? 0 : -99999999),
            'lines.*.unit_cost' => 'nullable|numeric|min:0|max:99999999',
        ];
    }
}
