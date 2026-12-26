<?php

namespace App\Models\Concerns;

use App\Support\Tenant;
use Illuminate\Database\Eloquent\Builder;

/** Fail closed: without a tenant, queries return nothing and writes throw. */
trait BelongsToCompany
{
    protected static function bootBelongsToCompany(): void
    {
        static::addGlobalScope('company', function (Builder $query) {
            $id = app(Tenant::class)->companyId;
            $id === null
                ? $query->whereRaw('1 = 0')
                : $query->where($query->getModel()->getTable().'.company_id', $id);
        });
        static::creating(fn ($model) => $model->company_id = app(Tenant::class)->id());
    }
}
