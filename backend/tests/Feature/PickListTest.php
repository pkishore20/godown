<?php

namespace Tests\Feature;

use Tests\TestCase;

class PickListTest extends TestCase
{
    public function test_picked_quantities_come_back_under_their_own_line(): void
    {
        $this->company();
        $order = $this->postJson('/api/v1/documents', [
            'type' => 'sales_order', 'warehouse_id' => $this->warehouseId(), 'party_id' => $this->party(),
            'lines' => [['item_id' => $this->item(), 'qty' => 4], ['item_id' => $this->item(), 'qty' => 2]],
        ])->assertCreated()->json();
        $line = $order['lines'][1]['id'];

        $this->putJson("/api/v1/documents/{$order['id']}/progress", ['picked' => [$line => 2]])->assertOk();

        $this->assertSame([$line => 2], $this->getJson("/api/v1/documents/{$order['id']}")->assertOk()->json('meta.picked'));
    }
}
