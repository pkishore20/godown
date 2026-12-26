<?php

namespace App\Http\Requests\Auth;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rules\Password;

class RegisterRequest extends FormRequest
{
    public function authorize(): bool
    {
        // Resellers who provision customers themselves turn public signup off.
        abort_unless(config('app.allow_signup'), 403, 'Sign up is closed. Contact your software provider.');

        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'company' => 'required|string|max:120',
            'name' => 'required|string|max:80',
            'email' => 'required|email|max:190|unique:users,email',
            'password' => ['required', Password::min(8)->letters()->numbers()],
            'state_code' => 'nullable|digits:2',
        ];
    }
}
