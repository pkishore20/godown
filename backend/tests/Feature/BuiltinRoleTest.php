<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** The owner may change what a built-in role can do, in their own company only. */
class BuiltinRoleTest extends TestCase
{
    use RefreshDatabase;

    public function test_owner_changes_and_resets_a_built_in_role(): void
    {
        $this->seed(DatabaseSeeder::class);
        $user = fn (string $who) => User::where('email', "{$who}@demo.test")->firstOrFail();

        $this->actingAs($user('owner'));
        $this->putJson('/api/v1/settings/roles/builtin/sales', ['permissions' => ['items.view']])->assertNoContent();
        $this->assertSame(['items.view'], $user('sales')->permissions());
        $this->putJson('/api/v1/settings/roles/builtin/owner', ['permissions' => ['items.view']])->assertNotFound();
        $this->putJson('/api/v1/settings/roles/builtin/sales', ['permissions' => ['users.manage']])->assertUnprocessable();

        $this->deleteJson('/api/v1/settings/roles/builtin/sales')->assertNoContent();
        $this->assertContains('sales.view', $user('sales')->permissions());

        $this->actingAs($user('manager'));
        $this->putJson('/api/v1/settings/roles/builtin/sales', ['permissions' => ['items.view']])->assertForbidden();
    }
}
