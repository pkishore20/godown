<?php

namespace Tests\Feature;

use Tests\TestCase;

class TenancyAndAccessTest extends TestCase
{
    public function test_guests_are_rejected(): void
    {
        $this->getJson('/api/v1/items')->assertUnauthorized();
        $this->flushHeaders()->get('/api/v1/accounts/tally')->assertUnauthorized();
    }

    public function test_one_company_can_never_see_or_use_anothers_records(): void
    {
        $a = $this->company('a@test.dev');
        $item = $this->item();
        $customer = $this->party();
        $this->opening($item, 10);
        $invoice = $this->doc('invoice', [['item_id' => $item, 'qty' => 1]], ['party_id' => $customer])->assertCreated()->json('id');
        $warehouse = $this->warehouseId();

        app('auth')->forgetGuards();
        $this->company('b@test.dev');

        $this->getJson("/api/v1/items/{$item}")->assertNotFound();
        $this->getJson("/api/v1/items/{$item}/ledger")->assertNotFound();
        $this->getJson("/api/v1/parties/{$customer}")->assertNotFound();
        $this->getJson("/api/v1/documents/{$invoice}")->assertNotFound();
        $this->postJson("/api/v1/documents/{$invoice}/cancel", ['reason' => 'x'])->assertNotFound();
        $this->assertSame(0, $this->getJson('/api/v1/items')->json('total'));
        // Foreign ids in a payload are refused too.
        $this->postJson('/api/v1/documents', ['type' => 'invoice', 'warehouse_id' => $warehouse, 'lines' => [['item_id' => $item, 'qty' => 1]]])->assertNotFound();
        $this->doc('invoice', [['item_id' => $item, 'qty' => 1]])->assertNotFound();
        $this->postJson('/api/v1/payments', ['direction' => 'in', 'party_id' => $customer, 'amount' => 1, 'method' => 'cash'])->assertNotFound();
    }

    public function test_roles_limit_what_staff_can_do(): void
    {
        $owner = $this->company();
        $item = $this->item();
        $this->opening($item, 5);
        $sales = $this->role($owner, 'sales');
        $this->as($sales);

        $this->getJson('/api/v1/items')->assertOk();
        $this->postJson('/api/v1/items', ['sku' => 'X', 'name' => 'X'])->assertForbidden();
        $this->getJson('/api/v1/accounts/overview')->assertForbidden();
        $this->getJson('/api/v1/settings/users')->assertForbidden();
        $this->getJson('/api/v1/parties?type=supplier')->assertForbidden();
        $this->doc('purchase_order', [['item_id' => $item, 'qty' => 1]])->assertForbidden();
    }

    public function test_heavy_discount_by_staff_waits_for_approval(): void
    {
        $owner = $this->company();
        $item = $this->item();
        $customer = $this->party();
        $this->as($this->role($owner, 'sales'));
        $order = $this->doc('sales_order', [['item_id' => $item, 'qty' => 1, 'discount_pct' => 40]], ['party_id' => $customer])->assertCreated();
        $order->assertJsonPath('status', 'pending_approval');
        $this->postJson("/api/v1/documents/{$order->json('id')}/approve")->assertForbidden();
        $this->doc('delivery_challan', [['item_id' => $item, 'qty' => 1]], ['party_id' => $customer, 'source_id' => $order->json('id')])->assertStatus(422);

        $this->as($owner);
        $this->postJson("/api/v1/documents/{$order->json('id')}/approve")->assertOk()->assertJsonPath('status', 'confirmed');
    }

    public function test_plan_limits_apply(): void
    {
        $owner = $this->company();
        foreach (['a', 'b'] as $n) {
            $this->postJson('/api/v1/settings/users', ['name' => $n, 'email' => "{$n}@x.dev", 'password' => 'Secret123', 'role' => 'sales'])->assertCreated();
        }
        $this->postJson('/api/v1/settings/users', ['name' => 'c', 'email' => 'c@x.dev', 'password' => 'Secret123', 'role' => 'sales'])->assertStatus(422);
        $this->postJson('/api/v1/branches', ['name' => 'Two', 'code' => 'TWO'])->assertStatus(422);
    }

    public function test_login_is_rate_limited(): void
    {
        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/v1/auth/login', ['email' => 'no@test.dev', 'password' => 'wrong'])->assertStatus(422);
        }
        $this->postJson('/api/v1/auth/login', ['email' => 'no@test.dev', 'password' => 'wrong'])->assertStatus(429);
    }
}
