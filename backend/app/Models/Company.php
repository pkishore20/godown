<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Company extends Model
{
    protected $guarded = ['id', 'plan'];

    protected $casts = ['settings' => 'array'];

    public const DEFAULT_SETTINGS = [
        'allow_negative_stock' => false,
        'po_approval_above' => 50000,
        'discount_approval_above' => 15,
        'expiry_alert_days' => 30,
        'low_stock_alerts' => true,
        'overdue_alerts' => true,
        'upi_id' => '',
        'invoice_terms' => 'Goods once sold are subject to our return policy.',
        'round_totals' => true,
    ];

    public function setting(string $key): mixed
    {
        return $this->settings[$key] ?? self::DEFAULT_SETTINGS[$key] ?? null;
    }
}
