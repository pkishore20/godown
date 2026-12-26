<?php

namespace App\Models;

use App\Models\Concerns\BelongsToCompany;
use App\Models\Concerns\HidesCosts;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class StockOrderLine extends Model
{
    use BelongsToCompany, HidesCosts;

    protected $guarded = ['id', 'company_id'];

    public $timestamps = false;

    protected $casts = ['qty' => 'float', 'expected_qty' => 'float', 'unit_cost' => 'float'];

    /** @return BelongsTo<Item, $this> */
    public function item(): BelongsTo
    {
        return $this->belongsTo(Item::class);
    }

    /** @return BelongsTo<Batch, $this> */
    public function batch(): BelongsTo
    {
        return $this->belongsTo(Batch::class);
    }

    protected function costAttributes(): array
    {
        return ['unit_cost'];
    }
}
