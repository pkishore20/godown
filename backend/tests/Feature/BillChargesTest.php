<?php

namespace Tests\Feature;

use Tests\TestCase;

class BillChargesTest extends TestCase
{
    public function test_shipping_round_off_rupee_discount_and_typed_lines(): void
    {
        $this->company();
        $item = $this->item();
        $customer = $this->party('customer');
        $vendor = $this->party('supplier');
        $this->doc('bill', [['item_id' => $item, 'qty' => 10, 'price' => 60]], ['party_id' => $vendor])->assertCreated();

        $doc = $this->doc('invoice', [
            ['item_id' => $item, 'qty' => 3, 'price' => 100, 'discount' => 10, 'tax_rate' => 18],
            ['description' => 'Fitting work', 'qty' => 1, 'price' => 200.25, 'tax_rate' => 0],
        ], ['party_id' => $customer, 'shipping' => 50, 'round_off' => -0.45])->assertCreated()->json();

        // 290 + 52.20 tax + 200.25 + 50 shipping - 0.45
        $this->assertSame([50.0, -0.45, 592.0], [(float) $doc['shipping'], (float) $doc['round_off'], (float) $doc['total']]);
        $this->assertSame(290.0, (float) $doc['lines'][0]['taxable']);
        $this->assertNull($doc['lines'][1]['item_id']);
        $this->assertSame('Fitting work', $this->getJson("/api/v1/documents/{$doc['id']}")->json('lines.1.description'));
        $this->getJson('/api/v1/accounts/gst?from=2000-01-01&to=2100-01-01')->assertOk();

        $this->doc('invoice', [['qty' => 1, 'price' => 5]], ['party_id' => $customer])->assertStatus(422);
        $this->doc('invoice', [['item_id' => $item, 'qty' => 1, 'price' => 10, 'discount' => 11]], ['party_id' => $customer])->assertStatus(422);
        $this->doc('invoice', [['item_id' => $item, 'qty' => 1]], ['party_id' => $customer, 'round_off' => 5])->assertStatus(422);
    }
}
