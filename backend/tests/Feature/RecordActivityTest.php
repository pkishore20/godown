<?php

namespace Tests\Feature;

use Tests\TestCase;

class RecordActivityTest extends TestCase
{
    public function test_a_bill_has_its_own_log(): void
    {
        $owner = $this->company();
        $item = $this->item();
        $vendor = $this->party('supplier');
        $bill = $this->doc('bill', [['item_id' => $item, 'qty' => 1, 'price' => 7391.37]], ['party_id' => $vendor])->assertCreated()->json('id');
        $payment = $this->postJson('/api/v1/payments', ['direction' => 'out', 'party_id' => $vendor, 'amount' => 100, 'method' => 'cash', 'allocations' => [['document_id' => $bill, 'amount' => 100]]])->assertCreated()->json('id');

        $titles = fn () => implode('|', array_column($this->getJson("/api/v1/documents/{$bill}/activity")->assertOk()->json(), 'title'));
        $this->assertMatchesRegularExpression('/Payment .* made\|Bill .* created/', $titles());
        $this->postJson("/api/v1/payments/{$payment}/cancel")->assertSuccessful();
        $this->assertStringContainsString('cancelled', $titles());

        // Warehouse staff see that the bill happened, not what it cost.
        $this->as($this->role($owner, 'warehouse'));
        $body = $this->getJson("/api/v1/documents/{$bill}/activity")->assertOk()->getContent();
        $this->assertDoesNotMatchRegularExpression('/7,?391|8,?72[12]|Amount|Payment/', $body);
    }
}
