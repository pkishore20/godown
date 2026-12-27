<?php

namespace Tests\Feature;

use App\Models\User;
use App\Support\Access;
use Tests\TestCase;

class AccessTest extends TestCase
{
    private function userWith(array $permissions, string $email): User
    {
        $role = $this->postJson('/api/v1/settings/roles', ['name' => "Role {$email}", 'permissions' => $permissions])->assertCreated()->json('id');
        $this->postJson('/api/v1/settings/users', ['name' => 'Custom', 'email' => $email, 'password' => 'Secret123', 'role' => "custom:{$role}"])->assertCreated();

        return User::where('email', $email)->firstOrFail();
    }

    public function test_show_alone_gives_nothing_else(): void
    {
        $this->company();
        $party = $this->postJson('/api/v1/parties', ['type' => 'customer', 'name' => 'Asha'])->assertCreated()->json('id');
        $user = $this->userWith(['sales.view'], 'show@test.dev');

        $this->as($user);
        $this->getJson('/api/v1/parties?type=customer')->assertOk();
        $this->postJson('/api/v1/parties', ['type' => 'customer', 'name' => 'B'])->assertForbidden();
        $this->putJson("/api/v1/parties/{$party}", ['type' => 'customer', 'name' => 'B'])->assertForbidden();
        $this->getJson('/api/v1/parties?type=customer&format=csv')->assertForbidden();
        $this->getJson("/api/v1/parties/{$party}/activity")->assertForbidden();
        $this->getJson('/api/v1/documents/summary?type=invoice')->assertForbidden();
        $this->assertSame([], $this->getJson('/api/v1/dashboard/cards')->json());
    }

    public function test_each_right_opens_only_its_own_door(): void
    {
        $this->company();
        $party = $this->postJson('/api/v1/parties', ['type' => 'customer', 'name' => 'Asha'])->assertCreated()->json('id');
        $creator = $this->userWith(['sales.create'], 'create@test.dev');
        $owner = auth()->user();
        $editor = $this->userWith(['sales.edit', 'sales.export', 'sales.activity', 'sales.analytics'], 'edit@test.dev');

        $this->as($creator);
        $this->postJson('/api/v1/parties', ['type' => 'customer', 'name' => 'B'])->assertCreated();
        $this->putJson("/api/v1/parties/{$party}", ['type' => 'customer', 'name' => 'C'])->assertForbidden();

        $this->as($editor);
        $this->putJson("/api/v1/parties/{$party}", ['type' => 'customer', 'name' => 'C'])->assertOk();
        $this->postJson('/api/v1/parties', ['type' => 'customer', 'name' => 'D'])->assertForbidden();
        $this->get('/api/v1/parties?type=customer&format=csv')->assertOk();
        $this->getJson("/api/v1/parties/{$party}/activity")->assertOk();
        $this->assertNotEmpty($this->getJson('/api/v1/dashboard/cards')->json());
    }

    public function test_built_in_roles_keep_their_reach(): void
    {
        $owner = $this->company();
        $this->assertContains('sales.delete', $owner->permissions());
        $sales = $this->role($owner, 'sales')->permissions();
        foreach (['sales.create', 'sales.edit', 'sales.delete', 'sales.export', 'reports.create', 'stock.export'] as $p) {
            $this->assertContains($p, $sales);
        }
        foreach (['purchases.view', 'costs.view', 'stock.create', 'users.manage'] as $p) {
            $this->assertNotContains($p, $sales);
        }
        $this->assertSame(['items.view', 'items.export'], Access::complete(['items.export']));
    }
}
