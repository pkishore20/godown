<?php

namespace App\Http\Requests\Settings;

use App\Enums\Role;
use App\Support\Access;
use App\Support\Tenant;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SaveRoleRequest extends FormRequest
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:60', Rule::notIn(array_map(fn (Role $r) => ucfirst($r->value), Role::cases())),
                Rule::unique('custom_roles')->where('company_id', app(Tenant::class)->id())->ignore($this->route('id'))],
            'permissions' => 'required|array|min:1',
            'permissions.*' => ['string', Rule::in(Access::grantable())],
        ];
    }
}
