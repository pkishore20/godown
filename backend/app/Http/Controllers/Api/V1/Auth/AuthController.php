<?php

namespace App\Http\Controllers\Api\V1\Auth;

use App\Http\Controllers\Controller;
use App\Models\Branch;
use App\Models\Company;
use App\Models\User;
use App\Models\Warehouse;
use App\Support\Tenant;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function register(Request $request, Tenant $tenant)
    {
        // Resellers who provision customers themselves turn public signup off.
        abort_unless(config('app.allow_signup'), 403, 'Sign up is closed. Contact your software provider.');

        $data = $request->validate([
            'company' => 'required|string|max:120',
            'name' => 'required|string|max:80',
            'email' => 'required|email|max:190|unique:users,email',
            'password' => ['required', Password::min(8)->letters()->numbers()],
            'state_code' => 'nullable|digits:2',
        ]);

        $user = DB::transaction(function () use ($data, $tenant) {
            $company = Company::create(['name' => $data['company'], 'state_code' => $data['state_code'] ?? '33', 'email' => $data['email']]);

            return $tenant->run($company->id, function () use ($company, $data) {
                $branch = Branch::create(['name' => 'Main branch', 'code' => 'MAIN']);
                Warehouse::create(['branch_id' => $branch->id, 'name' => 'Main warehouse', 'code' => 'WH1']);
                $user = new User(['name' => $data['name'], 'email' => strtolower($data['email']), 'password' => $data['password'], 'role' => 'owner', 'branch_id' => $branch->id]);
                $user->company_id = $company->id;
                $user->save();

                return $user;
            });
        });

        Auth::guard('web')->login($user);
        $request->session()->regenerate();

        return response()->json($this->profile($user), 201);
    }

    public function login(Request $request)
    {
        $data = $request->validate(['email' => 'required|email', 'password' => 'required|string', 'remember' => 'boolean']);

        if (! Auth::guard('web')->attempt(['email' => strtolower($data['email']), 'password' => $data['password'], 'is_active' => true], $data['remember'] ?? false)) {
            throw ValidationException::withMessages(['email' => 'Email or password is incorrect.']);
        }
        $request->session()->regenerate();

        return $this->profile($request->user('web'));
    }

    public function logout(Request $request)
    {
        Auth::guard('web')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->noContent();
    }

    public function me(Request $request)
    {
        return $this->profile($request->user());
    }

    private function profile(User $user): array
    {
        $company = $user->company;

        return [
            'user' => ['id' => $user->id, 'name' => $user->name, 'email' => $user->email, 'role' => $user->role->value, 'branch_id' => $user->branch_id],
            'permissions' => $user->role->permissions(),
            'company' => ['id' => $company->id, 'name' => $company->name, 'gstin' => $company->gstin, 'state_code' => $company->state_code, 'address' => $company->address, 'phone' => $company->phone, 'email' => $company->email, 'plan' => $company->plan,
                'settings' => array_merge(Company::DEFAULT_SETTINGS, $company->settings ?? [])],
        ];
    }
}
