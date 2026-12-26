<?php

namespace App\Http\Controllers\Api\V1\Settings;

use App\Enums\Role;
use App\Exceptions\RuleViolation;
use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Branch;
use App\Models\Company;
use App\Models\Item;
use App\Models\User;
use App\Services\Audit;
use App\Services\Imports\CsvImporter;
use App\Services\PlanLimit;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

class SettingsController extends Controller
{
    public function updateCompany(Request $request, Audit $audit)
    {
        $data = $request->validate([
            'name' => 'sometimes|required|string|max:120',
            'gstin' => ['nullable', 'regex:/^[0-9]{2}[A-Z0-9]{13}$/'],
            'state_code' => 'sometimes|required|digits:2',
            'address' => 'nullable|string|max:500',
            'phone' => 'nullable|string|max:20',
            'email' => 'nullable|email',
            'settings' => 'sometimes|array',
            'settings.allow_negative_stock' => 'boolean',
            'settings.po_approval_above' => 'numeric|min:0',
            'settings.discount_approval_above' => 'numeric|between:0,100',
            'settings.expiry_alert_days' => 'integer|between:1,365',
            'settings.low_stock_alerts' => 'boolean',
            'settings.overdue_alerts' => 'boolean',
            'settings.round_totals' => 'boolean',
            'settings.upi_id' => ['nullable', 'regex:/^[\w.\-]{2,}@[a-zA-Z]{2,}$/'],
            'settings.invoice_terms' => 'nullable|string|max:500',
        ]);
        $company = Company::findOrFail($this->companyId());
        if (isset($data['settings'])) {
            $known = array_intersect_key($data['settings'], Company::DEFAULT_SETTINGS);
            $data['settings'] = array_merge($company->settings ?? [], $known);
        }
        $company->update($data);
        $audit->log('updated', 'Company settings changed');

        return $company;
    }

    public function users()
    {
        return User::forCompany($this->companyId())->with('branch:id,name')->orderBy('name')->get();
    }

    public function saveUser(Request $request, PlanLimit $limit, Audit $audit, ?int $id = null)
    {
        $user = $id ? User::forCompany($this->companyId())->findOrFail($id) : new User;
        $data = $request->validate([
            'name' => 'required|string|max:80',
            'email' => ['required', 'email', 'max:190', Rule::unique('users')->ignore($id)],
            'password' => [$id ? 'nullable' : 'required', Password::min(8)->letters()->numbers()],
            'role' => ['required', Rule::enum(Role::class)],
            'branch_id' => 'nullable|integer',
            'is_active' => 'boolean',
        ]);
        if (! empty($data['branch_id'])) {
            Branch::findOrFail($data['branch_id']);
        }
        $activating = $id ? ! $user->is_active && ! empty($data['is_active']) : ($data['is_active'] ?? true);
        if ($activating) {
            $limit->ensureRoom('users', User::forCompany($this->companyId())->where('is_active', true)->count());
        }
        if ($id === $request->user()->id && ($data['role'] !== 'owner' || ($data['is_active'] ?? true) === false)) {
            throw new RuleViolation('You cannot remove your own owner access.');
        }
        if (empty($data['password'])) {
            unset($data['password']);
        }
        $data['email'] = strtolower($data['email']);
        $user->fill($data);
        $user->company_id = $this->companyId();
        $user->save();
        $audit->log($id ? 'updated' : 'created', "User {$user->email} ({$user->role->value})", 'user', $user->id);

        return response()->json($user, $id ? 200 : 201);
    }

    public function changePassword(Request $request)
    {
        $data = $request->validate(['current' => 'required|current_password:web', 'password' => ['required', Password::min(8)->letters()->numbers()]]);
        $request->user()->update(['password' => $data['password']]);
        $request->session()->regenerate();

        return response()->noContent();
    }

    public function activity(Request $request)
    {
        return ActivityLog::with('user:id,name')->orderByDesc('id')->paginate($this->perPage($request));
    }

    public function plan()
    {
        $company = Company::findOrFail($this->companyId());

        return [
            'current' => $company->plan ?? 'starter',
            'plans' => config('plans'),
            'usage' => ['users' => User::forCompany($company->id)->where('is_active', true)->count(), 'branches' => Branch::count(), 'items' => Item::count()],
        ];
    }

    public function import(Request $request, string $kind, CsvImporter $importer, Audit $audit)
    {
        $request->validate(['file' => 'required|file|max:2048|mimetypes:text/plain,text/csv,application/csv,application/vnd.ms-excel']);
        $count = $importer->import($kind, $request->file('file')->getRealPath());
        $audit->log('import', "Imported {$count} {$kind} rows");

        return ['imported' => $count];
    }
}
