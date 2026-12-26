<?php

namespace App\Http\Requests\Settings;

use App\Enums\Role;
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
            'role' => ['required', Rule::enum(Role::class)],
            'branch_id' => 'nullable|integer',
            'is_active' => 'boolean',
        ];
    }
}
