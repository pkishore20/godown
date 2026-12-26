<?php

namespace App\Models;

use App\Models\Concerns\BelongsToCompany;
use App\Models\Concerns\HidesCosts;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property float|null $on_hand Only when selected by the query.
 * @property float|null $on_order Only when selected by the query.
 */
class Item extends Model
{
    use BelongsToCompany, HidesCosts;

    protected $guarded = ['id', 'company_id'];

    protected $casts = ['track_batch' => 'boolean', 'is_kit' => 'boolean', 'is_active' => 'boolean', 'sale_price' => 'float', 'purchase_price' => 'float', 'tax_rate' => 'float', 'avg_cost' => 'float', 'reorder_level' => 'float', 'reorder_qty' => 'float'];

    /** @return HasMany<ItemUnit, $this> */
    public function units(): HasMany
    {
        return $this->hasMany(ItemUnit::class);
    }

    /** @return HasMany<KitComponent, $this> */
    public function components(): HasMany
    {
        return $this->hasMany(KitComponent::class, 'kit_id');
    }

    /** @return HasMany<Batch, $this> */
    public function batches(): HasMany
    {
        return $this->hasMany(Batch::class);
    }

    /** @return HasMany<StockBalance, $this> */
    public function balances(): HasMany
    {
        return $this->hasMany(StockBalance::class);
    }

    protected function costAttributes(): array
    {
        return ['purchase_price', 'avg_cost'];
    }
}
