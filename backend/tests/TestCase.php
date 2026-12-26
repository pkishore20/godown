<?php

namespace Tests;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    use RefreshDatabase;

    protected User $owner;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withHeader('Origin', 'http://localhost:3100')->withHeader('Accept', 'application/json');
    }

    protected function company(string $email = 'a@test.dev'): User
    {
        $this->postJson('/api/v1/auth/register', ['company' => 'Acme', 'name' => 'Owner', 'email' => $email, 'password' => 'Secret123'])->assertCreated();
        $user = User::where('email', $email)->firstOrFail();
        $this->actingAs($user);

        return $user;
    }

    protected function as(User $user): static
    {
        app('auth')->forgetGuards();

        return $this->actingAs($user);
    }

    protected function role(User $owner, string $role): User
    {
        $user = new User(['name' => $role, 'email' => "{$role}{$owner->company_id}@test.dev", 'password' => 'Secret123', 'role' => $role, 'branch_id' => $owner->branch_id, 'is_active' => true]);
        $user->company_id = $owner->company_id;
        $user->save();

        return $user;
    }

    protected function warehouseId(): int
    {
        return $this->getJson('/api/v1/warehouses')->json('0.id');
    }

    protected function item(array $extra = []): int
    {
        static $n = 0;

        return $this->postJson('/api/v1/items', $extra + ['sku' => 'S'.++$n, 'name' => "Item {$n}", 'sale_price' => 100, 'purchase_price' => 60, 'tax_rate' => 18])->assertCreated()->json('id');
    }

    protected function party(string $type = 'customer', array $extra = []): int
    {
        return $this->postJson('/api/v1/parties', $extra + ['type' => $type, 'name' => ucfirst($type).uniqid(), 'state_code' => '33'])->assertCreated()->json('id');
    }

    protected function doc(string $type, array $lines, array $extra = [])
    {
        return $this->postJson('/api/v1/documents', $extra + ['type' => $type, 'warehouse_id' => $this->warehouseId(), 'lines' => $lines]);
    }

    protected function opening(int $item, float $qty, float $cost = 60): void
    {
        $this->postJson('/api/v1/stock-orders', ['type' => 'opening', 'warehouse_id' => $this->warehouseId(), 'lines' => [['item_id' => $item, 'qty' => $qty, 'unit_cost' => $cost]]])->assertCreated();
    }

    protected function onHand(int $item): float
    {
        return (float) $this->getJson("/api/v1/items/{$item}")->json('on_hand');
    }
}
