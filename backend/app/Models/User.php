<?php

namespace App\Models;

use App\Enums\Role;
use App\Support\Access;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Foundation\Auth\User as Authenticatable;

/** Not tenant-scoped (needed to authenticate); query through forCompany(). */
class User extends Authenticatable
{
    protected $guarded = ['id', 'company_id'];

    protected $attributes = ['is_active' => true];

    protected $hidden = ['password', 'remember_token'];

    protected $casts = ['password' => 'hashed', 'role' => Role::class, 'is_active' => 'boolean'];

    /** @return BelongsTo<Company, $this> */
    public function company(): BelongsTo
    {
        return $this->belongsTo(Company::class);
    }

    /** @return BelongsTo<Branch, $this> */
    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class);
    }

    /** @return BelongsTo<CustomRole, $this> */
    public function customRole(): BelongsTo
    {
        // Read before the tenant is set; the company is checked in permissions().
        return $this->belongsTo(CustomRole::class)->withoutGlobalScope('company');
    }

    /** @return list<string> */
    public function permissions(): array
    {
        if ($this->role === Role::Owner) {
            return $this->role->permissions();
        }
        if ($this->role !== Role::Custom) {
            // The owner may have changed what this built-in role can do in their company.
            $own = $this->company->settings['role_permissions'][$this->role->value] ?? null;

            return is_array($own) ? array_values(array_intersect(Access::grantable(), $own)) : $this->role->permissions();
        }
        $custom = $this->customRole;

        return $custom && $custom->company_id === $this->company_id ? array_values(array_intersect(Access::grantable(), $custom->permissions)) : [];
    }

    public function allows(string $permission): bool
    {
        return in_array($permission, $this->permissions(), true);
    }

    public function scopeForCompany($query, int $companyId)
    {
        return $query->where('company_id', $companyId);
    }
}
