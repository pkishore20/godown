<?php

use App\Support\Access;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/** Roles made with "view" and "edit" keep the same reach under the finer rights. */
return new class extends Migration
{
    public function up(): void
    {
        foreach (DB::table('custom_roles')->get(['id', 'permissions']) as $role) {
            $permissions = Access::expand(json_decode($role->permissions, true) ?: []);
            DB::table('custom_roles')->where('id', $role->id)->update(['permissions' => json_encode($permissions)]);
        }
    }

    public function down(): void {}
};
