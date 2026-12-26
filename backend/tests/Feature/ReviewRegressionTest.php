<?php

namespace Tests\Feature;

use Illuminate\Http\UploadedFile;
use Tests\TestCase;

class ReviewRegressionTest extends TestCase
{
    public function test_a_walk_in_return_stays_cancellable_after_its_refund_was_cancelled(): void
    {
        $this->company();
        $item = $this->item();
        $this->opening($item, 5);
        $invoice = $this->doc('invoice', [['item_id' => $item, 'qty' => 1]])->json('id');
        $note = $this->doc('credit_note', [['item_id' => $item, 'qty' => 1]], ['source_id' => $invoice])->assertCreated()->json('id');
        $refund = $this->getJson('/api/v1/payments?direction=out')->json('data.0.id');

        $this->postJson("/api/v1/payments/{$refund}/cancel")->assertOk();
        $this->postJson("/api/v1/documents/{$note}/cancel", ['reason' => 'x'])->assertOk();
    }

    public function test_cancelling_a_matched_payment_frees_the_bank_line(): void
    {
        $this->company();
        $item = $this->item();
        $this->opening($item, 5);
        $invoice = $this->doc('invoice', [['item_id' => $item, 'qty' => 1]], ['party_id' => $this->party()])->json();
        $this->post('/api/v1/settings/import/bank', ['file' => UploadedFile::fake()->createWithContent('b.csv', "date,reference,amount\n2026-12-01,{$invoice['number']},{$invoice['total']}\n")])->assertOk();
        $this->assertSame('matched', $this->getJson('/api/v1/collections')->json('data.0.status'));

        $this->postJson('/api/v1/payments/'.$this->getJson('/api/v1/payments?direction=in')->json('data.0.id').'/cancel')->assertOk();
        $this->assertSame('unmatched', $this->getJson('/api/v1/collections')->json('data.0.status'));
    }

    public function test_below_cost_sales_billed_from_a_challan_are_reported(): void
    {
        $this->company();
        $item = $this->item();
        $this->opening($item, 5, 500);
        $customer = ['party_id' => $this->party()];
        $order = $this->doc('sales_order', [['item_id' => $item, 'qty' => 1]], $customer)->json('id');
        $challan = $this->doc('delivery_challan', [['item_id' => $item, 'qty' => 1]], $customer + ['source_id' => $order])->json('id');
        $this->doc('invoice', [['item_id' => $item, 'qty' => 1]], $customer + ['source_id' => $challan])->assertCreated();

        $this->assertCount(1, $this->getJson('/api/v1/leaks')->json('below_cost'));
    }

    public function test_a_dismissed_suggestion_returns_if_it_is_still_true_a_week_later(): void
    {
        $this->company();
        $item = $this->item(['reorder_level' => 5]);
        $keys = fn () => collect($this->getJson('/api/v1/decisions')->json())->pluck('key');
        $this->postJson('/api/v1/decisions', ['key' => "reorder:{$item}", 'state' => 'dismissed'])->assertNoContent();
        $this->assertNotContains("reorder:{$item}", $keys());

        $this->travel(8)->days();
        $this->assertContains("reorder:{$item}", $keys());
    }

    public function test_a_count_cannot_list_the_same_stock_twice(): void
    {
        $this->company();
        $item = $this->item();
        $this->postJson('/api/v1/stock-orders', ['type' => 'count', 'warehouse_id' => $this->warehouseId(), 'lines' => [['item_id' => $item, 'qty' => 1], ['item_id' => $item, 'qty' => 2]]])->assertStatus(422);
    }

    public function test_a_future_dated_invoice_is_not_todays_sale(): void
    {
        $this->company();
        $item = $this->item();
        $this->opening($item, 5);
        $this->doc('invoice', [['item_id' => $item, 'qty' => 1]], ['date' => now()->addDays(3)->toDateString()])->assertCreated();

        $this->assertEquals(0, $this->getJson('/api/v1/dashboard')->json('sales_today'));
    }

    public function test_approvers_can_list_who_to_assign_a_mission_to(): void
    {
        $owner = $this->company();
        $manager = $this->role($owner, 'manager');
        $this->getJson('/api/v1/missions')->assertOk();
        $this->as($manager)->getJson('/api/v1/missions/assignees')->assertOk()->assertJsonCount(2);
        $this->as($this->role($owner, 'sales'))->getJson('/api/v1/missions/assignees')->assertForbidden();
    }

    public function test_cancelling_a_purchase_takes_its_price_out_of_the_average_cost(): void
    {
        $this->company();
        $item = $this->item();
        $this->opening($item, 10, 60);
        $bill = $this->doc('bill', [['item_id' => $item, 'qty' => 10, 'price' => 100]], ['party_id' => $this->party('supplier')])->assertCreated()->json('id');
        $this->assertEquals(80, $this->getJson("/api/v1/items/{$item}")->json('avg_cost'));

        $this->postJson("/api/v1/documents/{$bill}/cancel", ['reason' => 'wrong price'])->assertOk();
        $this->assertEquals(60, $this->getJson("/api/v1/items/{$item}")->json('avg_cost'));
    }

    public function test_billing_directly_cannot_get_round_the_purchase_approval_limit(): void
    {
        $owner = $this->company();
        $item = $this->item();
        $supplier = $this->party('supplier');
        $this->putJson('/api/v1/settings/company', ['settings' => ['po_approval_above' => 1000]])->assertOk();
        $buyer = $this->role($owner, 'purchase');
        $this->getJson('/api/v1/warehouses')->assertOk();
        $this->as($buyer);

        $this->doc('bill', [['item_id' => $item, 'qty' => 100, 'price' => 60]], ['party_id' => $supplier])->assertStatus(422);
        $this->doc('goods_receipt', [['item_id' => $item, 'qty' => 100, 'price' => 60]], ['party_id' => $supplier])->assertStatus(422);
        $this->doc('bill', [['item_id' => $item, 'qty' => 5, 'price' => 60]], ['party_id' => $supplier])->assertCreated();
    }
}
