<?php

namespace App\Http\Requests\Settings;

use App\Enums\Role;
use App\Models\CustomRole;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

class SaveUserRequest extends FormRequest
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        $id = $this->route('id');

        return [
            'name' => 'required|string|max:80',
            'email' => ['required', 'email', 'max:190', Rule::unique('users')->ignore($id)],
            'password' => [$id ? 'nullable' : 'required', Password::min(8)->letters()->numbers()],
            // A built-in role's name, or "custom:{id}" for one of this company's own.
            'role' => ['required', Rule::in([
                ...array_column(array_filter(Role::cases(), fn (Role $r) => $r !== Role::Custom), 'value'),
                ...CustomRole::pluck('id')->map(fn ($i) => "custom:{$i}"),
            ])],
            'branch_id' => 'nullable|integer',
            'is_active' => 'boolean',
        ];
    }
}
