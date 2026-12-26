<?php

namespace Tests\Feature;

use Illuminate\Http\UploadedFile;
use Tests\TestCase;

class HardeningTest extends TestCase
{
    public function test_a_rejected_order_cannot_be_cancelled_again(): void
    {
        $owner = $this->company();
        $item = $this->item();
        $customer = ['party_id' => $this->party()];
        $quote = $this->doc('quotation', [['item_id' => $item, 'qty' => 6]], $customer)->json('id');
        $this->as($this->role($owner, 'sales'));
        $order = $this->doc('sales_order', [['item_id' => $item, 'qty' => 6, 'discount_pct' => 50]], $customer + ['source_id' => $quote])->assertJsonPath('status', 'pending_approval')->json('id');
        $this->as($owner)->postJson("/api/v1/documents/{$order}/reject")->assertOk();

        $this->postJson("/api/v1/documents/{$order}/cancel", ['reason' => 'again'])->assertStatus(422);
        $this->assertEquals(0, $this->getJson("/api/v1/documents/{$quote}")->json('lines.0.fulfilled_qty'));
    }

    public function test_a_return_can_never_refund_more_than_was_charged(): void
    {
        $owner = $this->company();
        $item = $this->item();
        $this->opening($item, 5);
        $invoice = $this->doc('invoice', [['item_id' => $item, 'qty' => 1, 'discount_pct' => 10]])->json('id');
        $this->as($this->role($owner, 'sales'));

        foreach ([['price' => 100000], ['discount_pct' => 0], ['tax_rate' => 50]] as $inflated) {
            $this->doc('credit_note', [['item_id' => $item, 'qty' => 1] + $inflated], ['source_id' => $invoice])->assertStatus(422);
        }
        $this->doc('credit_note', [['item_id' => $item, 'qty' => 1]], ['party_id' => $this->party()])->assertStatus(422);
        $this->doc('credit_note', [['item_id' => $item, 'qty' => 1]], ['source_id' => $invoice])->assertCreated();
    }

    public function test_discount_limit_cannot_be_skipped_by_billing_directly(): void
    {
        $owner = $this->company();
        $item = $this->item();
        $this->opening($item, 5);
        $customer = ['party_id' => $this->party()];
        $sales = $this->role($owner, 'sales');
        $this->as($sales);
        $this->doc('invoice', [['item_id' => $item, 'qty' => 1, 'discount_pct' => 90]], $customer)->assertStatus(422);
        $this->doc('delivery_challan', [['item_id' => $item, 'qty' => 1, 'discount_pct' => 90]], $customer)->assertStatus(422);

        // An approved order carries its discount through to the invoice.
        $order = $this->doc('sales_order', [['item_id' => $item, 'qty' => 1, 'discount_pct' => 90]], $customer)->json('id');
        $this->as($owner)->postJson("/api/v1/documents/{$order}/approve")->assertOk();
        $this->as($sales)->doc('invoice', [['item_id' => $item, 'qty' => 1]], $customer + ['source_id' => $order])->assertCreated();
    }

    public function test_a_customers_order_cannot_be_billed_as_a_walk_in(): void
    {
        $this->company();
        $item = $this->item();
        $this->opening($item, 5);
        $order = $this->doc('sales_order', [['item_id' => $item, 'qty' => 1]], ['party_id' => $this->party()])->json('id');

        $this->doc('invoice', [['item_id' => $item, 'qty' => 1]], ['source_id' => $order])->assertStatus(422);
    }

    public function test_dues_net_off_opening_balance_advances_and_returns(): void
    {
        $this->company();
        $item = $this->item(['tax_rate' => 0]);
        $this->opening($item, 10);
        $customer = $this->party('customer', ['opening_balance' => 500]);
        $due = fn () => (float) $this->getJson("/api/v1/parties/{$customer}")->json('due');
        $pay = fn (float $amount) => $this->postJson('/api/v1/payments', ['direction' => 'in', 'party_id' => $customer, 'amount' => $amount, 'method' => 'cash'])->assertCreated();

        $pay(500);
        $this->assertSame(0.0, $due());

        $invoice = $this->doc('invoice', [['item_id' => $item, 'qty' => 2]], ['party_id' => $customer])->json('id');
        $pay(200);
        $this->doc('credit_note', [['item_id' => $item, 'qty' => 1]], ['party_id' => $customer, 'source_id' => $invoice])->assertCreated();
        $this->assertSame(-100.0, $due());
        $this->assertSame(-100.0, (float) $this->getJson('/api/v1/parties?type=customer')->json('data.0.due'));
        $this->assertSame(-100.0, (float) $this->getJson('/api/v1/accounts/overview')->json('receivable'));
    }

    public function test_quantities_and_amounts_that_round_to_zero_are_refused(): void
    {
        $this->company();
        $item = $this->item();
        $supplier = $this->party('supplier');
        $this->doc('bill', [['item_id' => $item, 'qty' => 0.0001]], ['party_id' => $supplier])->assertStatus(422);
        $this->postJson('/api/v1/payments', ['direction' => 'out', 'party_id' => $supplier, 'amount' => 0.001, 'method' => 'cash'])->assertStatus(422);
    }

    public function test_reactivating_a_user_respects_the_plan_limit(): void
    {
        $owner = $this->company();
        $limit = config('plans.starter.users');
        $spare = $this->role($owner, 'sales');
        $spare->forceFill(['is_active' => false])->save();
        for ($i = 1; $i < $limit; $i++) {
            $this->postJson('/api/v1/settings/users', ['name' => "U{$i}", 'email' => "u{$i}@test.dev", 'password' => 'Secret123', 'role' => 'sales'])->assertCreated();
        }

        $this->putJson("/api/v1/settings/users/{$spare->id}", ['name' => 'Back', 'email' => $spare->email, 'role' => 'sales', 'is_active' => true])->assertStatus(422);
    }

    public function test_imports_read_indian_dates_and_excel_encoding(): void
    {
        $this->company();
        $send = fn (string $kind, string $csv) => $this->post("/api/v1/settings/import/{$kind}", ['file' => UploadedFile::fake()->createWithContent('a.csv', $csv)]);

        $send('bank', "date,reference,amount\n05/12/2026,R1,10\n25/12/2026,R2,10\n")->assertOk();
        $this->assertSame(['2026-12-25', '2026-12-05'], collect($this->getJson('/api/v1/collections')->json('data'))->map(fn ($r) => substr($r['date'], 0, 10))->all());

        $send('customers', "name,address\nCaf\xE9 One,MG Road\n")->assertOk();
        $this->assertSame('Café One', $this->getJson('/api/v1/parties?type=customer')->json('data.0.name'));
    }

    public function test_malformed_input_is_a_client_error_not_a_crash(): void
    {
        $this->company();
        foreach (['items?q[]=a', 'documents?type[]=invoice', 'documents?type=invoice&status[]=x', 'items/99999999999999999999', 'documents?type=invoice&party_id[]=1',
            'search?q[]=ab', 'accounts/overview?from=next%20week', 'items?page=-1', 'reports/day-book?from=yesterday', 'items?q=%00'] as $url) {
            $status = $this->getJson("/api/v1/{$url}")->status();
            $this->assertLessThan(500, $status, "{$url} gave {$status}");
        }
    }

    public function test_guessing_one_password_is_limited_even_from_changing_addresses(): void
    {
        $try = fn (int $i) => $this->withServerVariables(['REMOTE_ADDR' => "10.0.0.{$i}"])->postJson('/api/v1/auth/login', ['email' => 'x@test.dev', 'password' => 'no'])->status();
        $codes = array_map($try, range(1, 16));

        $this->assertSame(429, end($codes));
        $this->assertLessThan(500, $this->postJson('/api/v1/auth/login', ['email' => ['a'], 'password' => 'no'])->status());
        $this->assertLessThan(500, $this->postJson('/api/v1/documents', ['type' => ['a']])->status());
    }

    public function test_another_company_cannot_reach_any_record(): void
    {
        $this->company();
        $item = $this->item();
        $this->opening($item, 5);
        $customer = $this->party();
        $doc = $this->doc('invoice', [['item_id' => $item, 'qty' => 1]], ['party_id' => $customer])->json('id');
        $payment = $this->postJson('/api/v1/payments', ['direction' => 'in', 'party_id' => $customer, 'amount' => 10, 'method' => 'cash'])->json('id');
        $warehouse = $this->warehouseId();

        app('auth')->forgetGuards();
        $this->company('b@test.dev');
        foreach (["items/{$item}", "items/{$item}/ledger", "parties/{$customer}", "documents/{$doc}", "payments/{$payment}"] as $url) {
            $this->getJson("/api/v1/{$url}")->assertNotFound();
        }
        $this->putJson("/api/v1/items/{$item}", ['name' => 'x'])->assertNotFound();
        $this->postJson("/api/v1/documents/{$doc}/cancel", ['reason' => 'x'])->assertNotFound();
        $this->postJson("/api/v1/payments/{$payment}/cancel")->assertNotFound();
        $this->postJson('/api/v1/documents', ['type' => 'invoice', 'warehouse_id' => $warehouse, 'lines' => [['item_id' => $item, 'qty' => 1]]])->assertNotFound();
        $this->assertSame([], $this->getJson('/api/v1/stock')->json('data'));
    }

    public function test_a_count_cannot_be_negative(): void
    {
        $this->company();
        $this->postJson('/api/v1/stock-orders', ['type' => 'count', 'warehouse_id' => $this->warehouseId(), 'lines' => [['item_id' => $this->item(), 'qty' => -1]]])
            ->assertUnprocessable()->assertJsonValidationErrorFor('lines.0.qty');
    }
}
