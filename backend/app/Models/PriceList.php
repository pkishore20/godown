<?php

namespace App\Models;

use App\Models\Concerns\BelongsToCompany;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class PriceList extends Model
{
    use BelongsToCompany;

    protected $guarded = ['id', 'company_id'];

    /** @return HasMany<PriceListItem, $this> */
    public function prices(): HasMany
    {
        return $this->hasMany(PriceListItem::class);
    }
}
