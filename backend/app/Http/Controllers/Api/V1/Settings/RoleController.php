<?php

namespace App\Http\Controllers\Api\V1\Settings;

use App\Enums\Role;
use App\Exceptions\RuleViolationException;
use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\SaveRoleRequest;
use App\Models\Company;
use App\Models\CustomRole;
use App\Services\AuditService;
use App\Support\Access;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class RoleController extends Controller
{
    public function index()
    {
        $changed = Company::findOrFail($this->companyId())->settings['role_permissions'] ?? [];

        return [
            'builtin' => collect(Role::cases())->reject(fn (Role $r) => $r === Role::Custom)
                ->map(fn (Role $r) => ['key' => $r->value, 'name' => ucfirst($r->value), 'permissions' => $changed[$r->value] ?? $r->permissions(), 'changed' => isset($changed[$r->value])])->values(),
            'custom' => CustomRole::withCount('users')->orderBy('name')->get(),
            'modules' => collect(Access::MODULES)->map(fn ($m, $key) => ['key' => $key, 'name' => $m[0], 'actions' => $m[1]])->values(),
            'extras' => Access::EXTRAS,
        ];
    }

    public function save(SaveRoleRequest $request, AuditService $audit, ?int $id = null)
    {
        $role = $id ? CustomRole::findOrFail($id) : new CustomRole;
        $data = $request->validated();
        $data['permissions'] = Access::complete($data['permissions']);
        $role->fill($data)->save();
        $audit->log($id ? 'updated' : 'created', "Role {$role->name}: ".implode(', ', $role->permissions), 'role', $role->id);

        return response()->json($role, $id ? 200 : 201);
    }

    /** Change what a built-in role can do in this company. The owner's role is fixed. */
    public function saveBuiltin(Request $request, AuditService $audit, string $key)
    {
        $data = $request->validate(['permissions' => 'required|array|min:1', 'permissions.*' => ['string', Rule::in(Access::grantable())]]);

        return $this->override($key, Access::complete($data['permissions']), $audit);
    }

    public function resetBuiltin(AuditService $audit, string $key)
    {
        return $this->override($key, null, $audit);
    }

    /** @param  ?list<string>  $permissions  null goes back to the standard rights */
    private function override(string $key, ?array $permissions, AuditService $audit)
    {
        $role = Role::tryFrom($key);
        abort_if($role === null || $role === Role::Owner || $role === Role::Custom, 404);

        $company = Company::findOrFail($this->companyId());
        $settings = $company->settings ?? [];
        if ($permissions === null) {
            unset($settings['role_permissions'][$key]);
        } else {
            $settings['role_permissions'][$key] = $permissions;
        }
        $company->update(['settings' => $settings]);
        $audit->log('updated', 'Role '.ucfirst($key).': '.($permissions === null ? 'back to standard' : implode(', ', $permissions)), 'role');

        return response()->noContent();
    }

    public function destroy(int $id, AuditService $audit)
    {
        $role = CustomRole::withCount('users')->findOrFail($id);
        if ($role->users_count > 0) {
            throw new RuleViolationException("{$role->users_count} user(s) have this role. Give them another one first.");
        }
        $role->delete();
        $audit->log('deleted', "Role {$role->name}", 'role', $id);

        return response()->noContent();
    }
}
