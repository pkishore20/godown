<?php

namespace App\Http\Requests\Trade;

use App\Enums\DocType;
use App\Models\Document;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;

class StoreDocumentRequest extends FormRequest
{
    public function authorize(): bool
    {
        Gate::authorize('create', [Document::class, $this->documentType()]);

        return true;
    }

    public function documentType(): DocType
    {
        $type = $this->input('type');

        return DocType::tryFrom(is_string($type) ? $type : '') ?? abort(422, 'Unknown document type.');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'warehouse_id' => 'required|integer',
            'party_id' => 'nullable|integer',
            'source_id' => 'nullable|integer',
            'date' => 'nullable|date|after:2000-01-01|before:+1 year',
            'due_date' => 'nullable|date',
            'party_ref' => 'nullable|string|max:60',
            'place_of_supply' => 'nullable|digits:2',
            'notes' => 'nullable|string|max:1000',
            'payment_method' => 'nullable|in:cash,upi,bank,card,cheque',
            'lines' => 'required|array|min:1|max:200',
            'shipping' => 'nullable|numeric|min:0|max:99999999',
            'round_off' => 'nullable|numeric|between:-1,1',
            'lines.*.item_id' => 'nullable|integer',
            'lines.*.discount' => 'nullable|numeric|min:0|max:999999999',
            'lines.*.source_line_id' => 'nullable|integer',
            'lines.*.batch_id' => 'nullable|integer',
            'lines.*.batch_no' => 'nullable|string|max:40',
            'lines.*.expiry_date' => 'nullable|date',
            'lines.*.qty' => 'required|numeric|min:0.001|max:9999999',
            'lines.*.unit' => 'nullable|string|max:15',
            'lines.*.price' => 'nullable|numeric|min:0|max:99999999',
            'lines.*.discount_pct' => 'nullable|numeric|min:0|max:100',
            'lines.*.tax_rate' => 'nullable|numeric|min:0|max:50',
            'lines.*.description' => 'required_without:lines.*.item_id|nullable|string|max:255',
        ];
    }
}
