<?php

namespace App\Http\Controllers\Api\V1\Settings;

use App\Exceptions\RuleViolationException;
use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\ChangePasswordRequest;
use App\Http\Requests\Settings\ImportFileRequest;
use App\Http\Requests\Settings\SaveUserRequest;
use App\Http\Requests\Settings\UpdateCompanyRequest;
use App\Models\ActivityLog;
use App\Models\Branch;
use App\Models\Company;
use App\Models\Item;
use App\Models\User;
use App\Services\AuditService;
use App\Services\Imports\CsvImportService;
use App\Services\PlanLimitService;
use Illuminate\Http\Request;

class SettingsController extends Controller
{
    public function updateCompany(UpdateCompanyRequest $request, AuditService $audit)
    {
        $data = $request->validated();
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

    public function saveUser(SaveUserRequest $request, PlanLimitService $limit, AuditService $audit, ?int $id = null)
    {
        $user = $id ? User::forCompany($this->companyId())->findOrFail($id) : new User;
        $data = $request->validated();
        if (! empty($data['branch_id'])) {
            Branch::findOrFail($data['branch_id']);
        }
        $activating = $id ? ! $user->is_active && ! empty($data['is_active']) : ($data['is_active'] ?? true);
        if ($activating) {
            $limit->ensureRoom('users', User::forCompany($this->companyId())->where('is_active', true)->count());
        }
        if ($id === $request->user()->id && ($data['role'] !== 'owner' || ($data['is_active'] ?? true) === false)) {
            throw new RuleViolationException('You cannot remove your own owner access.');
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

    public function changePassword(ChangePasswordRequest $request)
    {
        $data = $request->validated();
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

    public function import(ImportFileRequest $request, string $kind, CsvImportService $importer, AuditService $audit)
    {
        $count = $importer->import($kind, $request->file('file')->getRealPath());
        $audit->log('import', "Imported {$count} {$kind} rows");

        return ['imported' => $count];
    }
}
