<?php

namespace Tests\Feature;

use Tests\TestCase;

class DashboardDamageTest extends TestCase
{
    public function test_only_adjustments_for_damage_count_as_damaged(): void
    {
        $owner = $this->company();
        $item = $this->item();
        $this->opening($item, 10);
        $warehouse = $this->getJson('/api/v1/warehouses')->json('0.id');
        foreach (['Damaged in rain' => -2, 'Sample given' => -3] as $reason => $qty) {
            $this->postJson('/api/v1/stock-orders', ['type' => 'adjustment', 'warehouse_id' => $warehouse, 'reason' => $reason, 'lines' => [['item_id' => $item, 'qty' => $qty]]])->assertSuccessful();
        }
        $today = 'from='.now()->toDateString().'&to='.now()->toDateString();

        $this->assertEquals(2, $this->getJson("/api/v1/dashboard/cards/damaged?{$today}")->assertOk()->json('value'));
        $this->assertGreaterThan(0, $this->getJson("/api/v1/dashboard/cards/damage-value?{$today}")->assertOk()->json('value'));

        // Warehouse staff see how much was damaged, not what it cost.
        $this->as($this->role($owner, 'warehouse'));
        $this->getJson("/api/v1/dashboard/cards/damaged?{$today}")->assertOk();
        $this->getJson("/api/v1/dashboard/cards/damage-value?{$today}")->assertForbidden();
    }

    public function test_a_year_is_added_up_by_month(): void
    {
        $this->company();
        $item = $this->item();
        $this->opening($item, 10);
        $this->doc('invoice', [['item_id' => $item, 'qty' => 2, 'price' => 100]])->assertCreated();
        $year = 'from='.now()->year.'-01-01&to='.now()->year.'-12-31';

        $sales = $this->getJson("/api/v1/dashboard/cards/sales?{$year}&by=month")->assertOk()->json();
        $this->assertCount(12, $sales['series']);
        $this->assertSame(1, $sales['records']);
        $this->assertGreaterThan(0, $sales['series'][now()->month - 1]['value']);
        $this->assertEquals($sales['value'], array_sum(array_column($sales['series'], 'value')));
        $this->getJson("/api/v1/dashboard/cards/sales?{$year}")->assertUnprocessable();
    }
}
