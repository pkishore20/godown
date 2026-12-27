<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** What is unticked for a role is refused by the server, not only hidden. */
class RoleEnforcementTest extends TestCase
{
    use RefreshDatabase;

    private function user(string $who): User
    {
        return User::where('email', "{$who}@demo.test")->firstOrFail();
    }

    public function test_removing_costs_and_reports_from_a_role_closes_them(): void
    {
        $this->seed(DatabaseSeeder::class);
        $this->actingAs($this->user('owner'));
        $this->putJson('/api/v1/settings/roles/builtin/manager', ['permissions' => ['accounts.view', 'accounts.analytics', 'accounts.export', 'sales.view']])->assertNoContent();

        $this->actingAs($this->user('manager'));
        $overview = $this->getJson('/api/v1/accounts/overview')->assertOk()->json();
        foreach (['purchases', 'cost_of_goods', 'gross_profit', 'net_profit', 'payable', 'paid_out'] as $key) {
            $this->assertNull($overview[$key], $key);
        }
        $this->assertNotNull($overview['sales']);
        foreach (['accounts/gst', 'accounts/valuation', 'accounts/tally', 'reports', 'reports/day-book', 'reports/saved', 'items', 'stock'] as $path) {
            $this->getJson("/api/v1/{$path}")->assertForbidden();
        }
        $this->assertSame([], $this->getJson('/api/v1/leaks')->assertOk()->json('below_cost'));
    }

    public function test_day_book_leaves_purchases_out_without_the_right_to_costs(): void
    {
        $this->seed(DatabaseSeeder::class);
        $this->actingAs($this->user('owner'));
        $this->putJson('/api/v1/settings/roles/builtin/manager', ['permissions' => ['accounts.view', 'reports.view']])->assertNoContent();

        $this->actingAs($this->user('manager'));
        $types = collect($this->getJson('/api/v1/reports/day-book?from=2000-01-01')->assertOk()->json('rows'))->pluck('type');
        $this->assertNotEmpty($types);
        $this->assertEmpty($types->intersect(['bill', 'debit_note', 'purchase_order', 'goods_receipt', 'payment_out']));
    }
}
