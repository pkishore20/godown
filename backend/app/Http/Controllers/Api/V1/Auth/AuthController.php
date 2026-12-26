<?php

namespace App\Http\Controllers\Api\V1\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Requests\Auth\RegisterRequest;
use App\Http\Resources\SessionResource;
use App\Models\Branch;
use App\Models\Company;
use App\Models\User;
use App\Models\Warehouse;
use App\Support\Tenant;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function register(RegisterRequest $request, Tenant $tenant)
    {
        $data = $request->validated();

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

        return (new SessionResource($user))->response()->setStatusCode(201);
    }

    public function login(LoginRequest $request)
    {
        $data = $request->validated();

        if (! Auth::guard('web')->attempt(['email' => strtolower($data['email']), 'password' => $data['password'], 'is_active' => true], $data['remember'] ?? false)) {
            throw ValidationException::withMessages(['email' => 'Email or password is incorrect.']);
        }
        $request->session()->regenerate();

        return new SessionResource($request->user('web'));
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
        return new SessionResource($request->user());
    }
}
