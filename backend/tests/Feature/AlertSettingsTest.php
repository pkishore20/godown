<?php

namespace Tests\Feature;

use Tests\TestCase;

class AlertSettingsTest extends TestCase
{
    public function test_low_stock_and_overdue_alerts_can_be_switched_off(): void
    {
        $this->company();
        $item = $this->item(['reorder_level' => 5]);
        $this->postJson('/api/v1/stock-orders', ['type' => 'opening', 'warehouse_id' => $this->warehouseId(), 'lines' => [['item_id' => $item, 'qty' => 3]]])->assertCreated();
        $this->postJson('/api/v1/documents', [
            'type' => 'invoice', 'warehouse_id' => $this->warehouseId(), 'party_id' => $this->party(),
            'date' => now()->subDays(10)->toDateString(), 'due_date' => now()->subDays(5)->toDateString(),
            'lines' => [['item_id' => $item, 'qty' => 1]],
        ])->assertCreated();

        $kinds = fn () => collect($this->getJson('/api/v1/decisions')->assertOk()->json())->pluck('kind')->unique()->sort()->values()->all();
        $this->assertSame(['collect', 'reorder'], $kinds());

        $this->putJson('/api/v1/settings/company', ['settings' => ['low_stock_alerts' => false]])->assertOk();
        $this->assertSame(['collect'], $kinds());

        $this->putJson('/api/v1/settings/company', ['settings' => ['overdue_alerts' => false]])->assertOk();
        $this->assertSame([], $kinds());

        $this->putJson('/api/v1/settings/company', ['settings' => ['low_stock_alerts' => true, 'overdue_alerts' => true]])->assertOk();
        $this->assertSame(['collect', 'reorder'], $kinds());
    }
}
