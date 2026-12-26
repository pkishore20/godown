<?php

namespace App\Http\Requests\Settings;

use Illuminate\Foundation\Http\FormRequest;

class UpdateCompanyRequest extends FormRequest
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'name' => 'sometimes|required|string|max:120',
            'gstin' => ['nullable', 'regex:/^[0-9]{2}[A-Z0-9]{13}$/'],
            'state_code' => 'sometimes|required|digits:2',
            'address' => 'nullable|string|max:500',
            'phone' => 'nullable|string|max:20',
            'email' => 'nullable|email',
            'settings' => 'sometimes|array',
            'settings.allow_negative_stock' => 'boolean',
            'settings.po_approval_above' => 'numeric|min:0',
            'settings.discount_approval_above' => 'numeric|between:0,100',
            'settings.expiry_alert_days' => 'integer|between:1,365',
            'settings.low_stock_alerts' => 'boolean',
            'settings.overdue_alerts' => 'boolean',
            'settings.round_totals' => 'boolean',
            'settings.upi_id' => ['nullable', 'regex:/^[\w.\-]{2,}@[a-zA-Z]{2,}$/'],
            'settings.invoice_terms' => 'nullable|string|max:500',
        ];
    }
}
