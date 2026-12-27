<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class RolesAndSavedReportsTest extends TestCase
{
    private function userWith(array $permissions, string $email = 'c@test.dev'): User
    {
        $role = $this->postJson('/api/v1/settings/roles', ['name' => "Role {$email}", 'permissions' => $permissions])->assertCreated()->json('id');
        $this->postJson('/api/v1/settings/users', ['name' => 'Custom', 'email' => $email, 'password' => 'Secret123', 'role' => "custom:{$role}"])->assertCreated();

        return User::where('email', $email)->firstOrFail();
    }

    public function test_a_custom_role_gives_exactly_what_was_ticked(): void
    {
        $this->company();
        $item = $this->item();
        $user = $this->userWith(['items.edit']);

        $this->as($user);
        $this->assertEqualsCanonicalizing(['items.view', 'items.edit'], $this->getJson('/api/v1/auth/me')->json('permissions'));
        $this->assertArrayNotHasKey('purchase_price', $this->getJson("/api/v1/items/{$item}")->assertOk()->json());
        $this->getJson('/api/v1/documents?type=invoice')->assertForbidden();
        $this->getJson('/api/v1/settings/roles')->assertForbidden();
    }

    public function test_roles_cannot_grant_user_management_or_cross_companies(): void
    {
        $owner = $this->company();
        $this->postJson('/api/v1/settings/roles', ['name' => 'Boss', 'permissions' => ['users.manage']])->assertUnprocessable();
        $user = $this->userWith(['stock.view']);
        $role = $user->custom_role_id;
        $this->deleteJson("/api/v1/settings/roles/{$role}")->assertUnprocessable();

        app('auth')->forgetGuards();
        $this->company('other@test.dev');
        $this->deleteJson("/api/v1/settings/roles/{$role}")->assertNotFound();
        $this->postJson('/api/v1/settings/users', ['name' => 'X', 'email' => 'x@test.dev', 'password' => 'Secret123', 'role' => "custom:{$role}"])->assertUnprocessable();
        $this->postJson('/api/v1/settings/users', ['name' => 'Y', 'email' => 'y@test.dev', 'password' => 'Secret123', 'role' => 'custom'])->assertUnprocessable();
    }

    public function test_saved_reports_keep_costs_and_companies_apart(): void
    {
        Mail::fake();
        $owner = $this->company();
        $this->opening($this->item(), 3);
        $id = $this->postJson('/api/v1/reports/saved', ['report' => 'stock-summary'])->assertCreated()->json('id');
        $this->assertStringContainsString('value', $this->get("/api/v1/reports/saved/{$id}/download")->assertOk()->streamedContent());
        config(['mail.default' => 'log']);
        $this->postJson("/api/v1/reports/saved/{$id}/share", ['email' => 'a@b.dev'])->assertUnprocessable();
        config(['mail.default' => 'array']);
        $this->postJson("/api/v1/reports/saved/{$id}/share", ['email' => 'a@b.dev'])->assertNoContent();

        $sales = $this->role($owner, 'sales');
        $this->as($sales);
        $this->assertSame(0, $this->getJson('/api/v1/reports/saved')->json('total'));
        $this->get("/api/v1/reports/saved/{$id}/download")->assertNotFound();

        app('auth')->forgetGuards();
        $this->company('other@test.dev');
        $this->assertSame(0, $this->getJson('/api/v1/reports/saved')->json('total'));
        $this->deleteJson("/api/v1/reports/saved/{$id}")->assertNotFound();
    }

    public function test_a_report_keeps_only_the_chosen_columns_and_rows(): void
    {
        $owner = $this->company();
        $item = $this->item(['category' => 'Pipes']);
        $this->opening($item, 3);
        $body = fn (array $choice) => $this->get('/api/v1/reports/saved/'.$this->postJson('/api/v1/reports/saved', ['report' => 'stock-summary'] + $choice)->assertCreated()->json('id').'/download')->streamedContent();

        $this->assertStringStartsWith("name,qty\n\"Item", $body(['columns' => ['qty', 'name']]));
        $this->assertSame("sku,name\n", $body(['columns' => ['sku', 'name'], 'min_amount' => 100000]));
        $this->assertStringContainsString('Pipes', implode(',', $this->getJson('/api/v1/reports/saved/options?report=low-stock')->json('filter.options')));
        $this->postJson('/api/v1/reports/saved', ['report' => 'stock-summary', 'columns' => ['password']])->assertUnprocessable();
        $this->postJson('/api/v1/reports/saved', ['report' => 'stock-summary', 'min_amount' => 9, 'max_amount' => 1])->assertUnprocessable();

        // Without costs.view there is no value column, and no amount range to probe it with.
        $this->as($this->role($owner, 'sales'));
        $this->assertNull($this->getJson('/api/v1/reports/saved/options?report=stock-summary')->json('amount'));
        $this->postJson('/api/v1/reports/saved', ['report' => 'stock-summary', 'min_amount' => 1])->assertUnprocessable();
        $this->postJson('/api/v1/reports/saved', ['report' => 'stock-summary', 'columns' => ['value']])->assertUnprocessable();
    }
}
