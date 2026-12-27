<?php

namespace App\Http\Resources;

use App\Models\Company;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * The signed-in user, what they may do, and the company they work for.
 *
 * @mixin User
 */
class SessionResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $company = $this->company;

        return [
            'user' => [
                'id' => $this->id,
                'name' => $this->name,
                'email' => $this->email,
                'role' => $this->customRole->name ?? $this->role->value,
                'branch_id' => $this->branch_id,
            ],
            'permissions' => $this->permissions(),
            'company' => [
                'id' => $company->id,
                'name' => $company->name,
                'gstin' => $company->gstin,
                'state_code' => $company->state_code,
                'address' => $company->address,
                'phone' => $company->phone,
                'email' => $company->email,
                'plan' => $company->plan,
                'settings' => array_merge(Company::DEFAULT_SETTINGS, $company->settings ?? []),
            ],
        ];
    }
}
