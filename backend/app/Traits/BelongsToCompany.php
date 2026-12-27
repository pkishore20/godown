<?php

namespace App\Traits;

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
        // Returns nothing on purpose: a value here would stop the model's own creating hooks from running.
        static::creating(function ($model) {
            $model->company_id = app(Tenant::class)->id();
        });
    }
}
