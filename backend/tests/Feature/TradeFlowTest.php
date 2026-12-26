<?php

namespace Tests\Feature;

use Tests\TestCase;

class TradeFlowTest extends TestCase
{
    public function test_invoice_takes_stock_and_computes_gst_on_the_server(): void
    {
        $this->company();
        $item = $this->item();
        $this->opening($item, 10);
        $invoice = $this->doc('invoice', [['item_id' => $item, 'qty' => 2, 'discount_pct' => 10, 'total' => 1]], ['party_id' => $this->party()])->assertCreated();

        $invoice->assertJsonPath('taxable', 180)->assertJsonPath('cgst', 16.2)->assertJsonPath('sgst', 16.2)->assertJsonPath('total', 212)->assertJsonPath('status', 'unpaid');
        $this->assertSame(8.0, $this->onHand($item));

        $other = $this->doc('invoice', [['item_id' => $item, 'qty' => 1]], ['party_id' => $this->party('customer', ['state_code' => '32'])])->assertCreated();
        $other->assertJsonPath('igst', 18)->assertJsonPath('cgst', 0);
    }

    public function test_stock_can_never_go_negative_and_a_failed_invoice_leaves_no_trace(): void
    {
        $this->company();
        $plenty = $this->item();
        $scarce = $this->item();
        $this->opening($plenty, 10);
        $this->opening($scarce, 1);

        $this->doc('invoice', [['item_id' => $plenty, 'qty' => 5], ['item_id' => $scarce, 'qty' => 2]])->assertStatus(422);

        $this->assertSame(10.0, $this->onHand($plenty));
        $this->assertSame(0, $this->getJson('/api/v1/documents?type=invoice')->json('total'));
        // The number was not burnt by the failure.
        $this->assertStringEndsWith('/0001', $this->doc('invoice', [['item_id' => $plenty, 'qty' => 1]])->json('number'));
    }

    public function test_quote_order_challan_invoice_moves_stock_exactly_once(): void
    {
        $this->company();
        $item = $this->item();
        $customer = ['party_id' => $this->party()];
        $this->opening($item, 10);

        $quote = $this->doc('quotation', [['item_id' => $item, 'qty' => 6]], $customer)->json('id');
        $order = $this->doc('sales_order', [['item_id' => $item, 'qty' => 6]], $customer + ['source_id' => $quote])->assertCreated()->json('id');
        $this->assertSame(10.0, $this->onHand($item));

        $challan = $this->doc('delivery_challan', [['item_id' => $item, 'qty' => 4]], $customer + ['source_id' => $order])->assertCreated()->json('id');
        $this->getJson("/api/v1/documents/{$order}")->assertJsonPath('status', 'partial');
        $this->doc('delivery_challan', [['item_id' => $item, 'qty' => 3]], $customer + ['source_id' => $order])->assertStatus(422);

        $invoice = $this->doc('invoice', [['item_id' => $item, 'qty' => 4]], $customer + ['source_id' => $challan])->assertCreated()->json('id');
        $this->assertSame(6.0, $this->onHand($item));
        $this->doc('invoice', [['item_id' => $item, 'qty' => 1]], $customer + ['source_id' => $challan])->assertStatus(422);

        $this->postJson("/api/v1/documents/{$challan}/cancel", ['reason' => 'x'])->assertStatus(422);
        $this->postJson("/api/v1/documents/{$invoice}/cancel", ['reason' => 'x'])->assertOk();
        $this->postJson("/api/v1/documents/{$challan}/cancel", ['reason' => 'x'])->assertOk();
        $this->assertSame(10.0, $this->onHand($item));
        $this->getJson("/api/v1/documents/{$order}")->assertJsonPath('status', 'confirmed');
    }

    public function test_purchases_set_average_cost_and_bill_does_not_receive_twice(): void
    {
        $this->company();
        $item = $this->item();
        $supplier = ['party_id' => $this->party('supplier')];
        $this->opening($item, 10, 50);

        $po = $this->doc('purchase_order', [['item_id' => $item, 'qty' => 10, 'price' => 70]], $supplier)->json('id');
        $grn = $this->doc('goods_receipt', [['item_id' => $item, 'qty' => 10]], $supplier + ['source_id' => $po])->assertCreated()->json('id');
        $this->assertSame(20.0, $this->onHand($item));
        $this->getJson("/api/v1/items/{$item}")->assertJsonPath('avg_cost', 60);

        $bill = $this->doc('bill', [['item_id' => $item, 'qty' => 10, 'price' => 75]], $supplier + ['source_id' => $grn])->assertCreated()->json('id');
        $this->assertSame(20.0, $this->onHand($item));
        $this->getJson("/api/v1/documents/{$bill}/match")->assertOk()->assertJsonPath('0.price_diff', 5)->assertJsonPath('0.ok', false);
        $this->doc('bill', [['item_id' => $item, 'qty' => 1]], $supplier + ['source_id' => $po])->assertStatus(422);
    }

    public function test_payments_settle_oldest_first_and_cancel_restores_dues(): void
    {
        $this->company();
        $item = $this->item(['tax_rate' => 0]);
        $customer = $this->party();
        $this->opening($item, 10);
        $first = $this->doc('invoice', [['item_id' => $item, 'qty' => 1]], ['party_id' => $customer, 'date' => now()->subDays(3)->toDateString()])->json('id');
        $second = $this->doc('invoice', [['item_id' => $item, 'qty' => 1]], ['party_id' => $customer])->json('id');

        $payment = $this->postJson('/api/v1/payments', ['direction' => 'in', 'party_id' => $customer, 'amount' => 150, 'method' => 'upi'])->assertCreated()->json('id');
        $this->getJson("/api/v1/documents/{$first}")->assertJsonPath('status', 'paid');
        $this->getJson("/api/v1/documents/{$second}")->assertJsonPath('status', 'partial')->assertJsonPath('balance', 50);
        $this->postJson('/api/v1/payments', ['direction' => 'in', 'party_id' => $customer, 'amount' => 60, 'method' => 'cash', 'allocations' => [['document_id' => $second, 'amount' => 60]]])->assertStatus(422);
        $this->postJson("/api/v1/documents/{$first}/cancel", ['reason' => 'x'])->assertStatus(422);

        $this->postJson("/api/v1/payments/{$payment}/cancel")->assertOk();
        $this->getJson("/api/v1/parties/{$customer}")->assertJsonPath('due', 200);
    }

    public function test_credit_note_returns_stock_and_reduces_the_due_amount(): void
    {
        $this->company();
        $item = $this->item(['tax_rate' => 0]);
        $customer = ['party_id' => $this->party()];
        $this->opening($item, 10);
        $invoice = $this->doc('invoice', [['item_id' => $item, 'qty' => 5]], $customer)->json('id');

        $note = $this->doc('credit_note', [['item_id' => $item, 'qty' => 2]], $customer + ['source_id' => $invoice])->assertCreated()->json('id');
        $this->assertSame(7.0, $this->onHand($item));
        $this->getJson("/api/v1/documents/{$invoice}")->assertJsonPath('balance', 300);
        $this->doc('credit_note', [['item_id' => $item, 'qty' => 4]], $customer + ['source_id' => $invoice])->assertStatus(422);

        $this->postJson("/api/v1/documents/{$note}/cancel", ['reason' => 'x'])->assertOk();
        $this->getJson("/api/v1/documents/{$invoice}")->assertJsonPath('balance', 500);
        $this->assertSame(5.0, $this->onHand($item));
    }

    public function test_walk_in_bills_are_paid_at_the_counter_and_refunded_on_return(): void
    {
        $this->company();
        $item = $this->item(['tax_rate' => 0]);
        $this->opening($item, 10);

        $bill = $this->doc('invoice', [['item_id' => $item, 'qty' => 2]], ['payment_method' => 'upi'])->assertCreated();
        $bill->assertJsonPath('status', 'paid');
        $this->getJson("/api/v1/documents/{$bill->json('id')}")->assertJsonPath('status', 'paid')->assertJsonPath('balance', 0);
        $this->getJson('/api/v1/accounts/overview')->assertJsonPath('receivable', 0)->assertJsonPath('collected', 200);

        $note = $this->doc('credit_note', [['item_id' => $item, 'qty' => 1]], ['source_id' => $bill->json('id')])->assertCreated()->json('id');
        $this->getJson('/api/v1/accounts/overview')->assertJsonPath('paid_out', 100);
        $this->getJson('/api/v1/reports/day-book')->assertOk();
        $this->postJson("/api/v1/documents/{$note}/cancel", ['reason' => 'x'])->assertOk();
        $this->getJson('/api/v1/accounts/overview')->assertJsonPath('paid_out', 0);
        $this->postJson('/api/v1/payments', ['direction' => 'in', 'amount' => 5, 'method' => 'cash'])->assertStatus(422);
    }

    public function test_alternate_units_kits_and_batches(): void
    {
        $this->company();
        $screw = $this->item(['units' => [['unit' => 'box', 'factor' => 50]]]);
        $this->opening($screw, 200);
        $this->doc('invoice', [['item_id' => $screw, 'qty' => 2, 'unit' => 'box']])->assertCreated()->assertJsonPath('lines.0.price', 5000);
        $this->assertSame(100.0, $this->onHand($screw));

        $kit = $this->item(['is_kit' => true, 'components' => [['item_id' => $screw, 'qty' => 10]]]);
        $this->doc('invoice', [['item_id' => $kit, 'qty' => 3]])->assertCreated();
        $this->assertSame(70.0, $this->onHand($screw));

        $glue = $this->item(['track_batch' => true]);
        $this->doc('invoice', [['item_id' => $glue, 'qty' => 1]])->assertStatus(422);
        $this->doc('goods_receipt', [['item_id' => $glue, 'qty' => 5, 'batch_no' => 'B1', 'expiry_date' => now()->addDays(5)->toDateString()]], ['party_id' => $this->party('supplier')])->assertCreated();
        $batch = $this->getJson('/api/v1/batches?expiring=1')->assertJsonPath('total', 1)->json('data.0.id');
        $this->doc('invoice', [['item_id' => $glue, 'qty' => 2, 'batch_id' => $batch]])->assertCreated();
        $this->assertSame(3.0, $this->onHand($glue));
    }

    public function test_transfer_count_and_adjustment(): void
    {
        $owner = $this->company();
        $item = $this->item();
        $this->opening($item, 10);
        $from = $this->warehouseId();
        $to = $this->postJson('/api/v1/warehouses', ['name' => 'Second', 'code' => 'W2', 'branch_id' => $owner->branch_id])->assertCreated()->json('id');
        $order = fn (string $type, float $qty, array $extra = []) => $this->postJson('/api/v1/stock-orders', $extra + ['type' => $type, 'warehouse_id' => $from, 'lines' => [['item_id' => $item, 'qty' => $qty]]]);

        $order('transfer', 4, ['to_warehouse_id' => $to])->assertCreated();
        $order('transfer', 40, ['to_warehouse_id' => $to])->assertStatus(422);
        $order('adjustment', -1, ['reason' => 'Damaged'])->assertCreated();
        $count = $order('count', 3)->assertCreated()->json('id');
        $this->assertSame(9.0, $this->onHand($item));
        $this->postJson("/api/v1/stock-orders/{$count}/post")->assertOk();
        $this->postJson("/api/v1/stock-orders/{$count}/post")->assertStatus(422);
        $this->assertSame(7.0, $this->onHand($item));
        $this->getJson("/api/v1/items/{$item}/ledger")->assertJsonPath('data.0.running', 7);
    }
}
