<?php

namespace Tests\Feature;

use App\Http\Controllers\Api\V1\Payments\CollectionController;
use Illuminate\Http\UploadedFile;
use Tests\TestCase;

class AccountsAndCollectionsTest extends TestCase
{
    public function test_overview_gst_reports_tally_and_insights(): void
    {
        $owner = $this->company();
        $item = $this->item(['reorder_level' => 20, 'reorder_qty' => 50]);
        $this->opening($item, 10, 60);
        $this->doc('invoice', [['item_id' => $item, 'qty' => 2]], ['party_id' => $this->party()])->assertCreated();

        $this->getJson('/api/v1/accounts/overview')->assertOk()->assertJsonPath('sales', 200)->assertJsonPath('cost_of_goods', 120)->assertJsonPath('gross_profit', 80)->assertJsonPath('receivable', 236);
        $this->getJson('/api/v1/accounts/gst')->assertOk()->assertJsonPath('gstr3b.payable.cgst', 18);
        $this->getJson('/api/v1/accounts/valuation')->assertOk()->assertJsonPath('total_value', 480);
        $xml = $this->get('/api/v1/accounts/tally')->assertOk()->getContent();
        $this->assertNotFalse(simplexml_load_string($xml));

        foreach ($this->getJson('/api/v1/reports')->json() as $report) {
            $this->getJson("/api/v1/reports/{$report['key']}")->assertOk();
            $this->get("/api/v1/reports/{$report['key']}?format=csv")->assertOk()->streamedContent();
        }
        foreach (['dashboard', 'dashboard/branches', 'dashboard/setup', 'action-centre', 'decisions', 'trust-score', 'leaks', 'reorder', 'search?q=Item', 'warehouses', 'stock', 'stock-orders', 'collections', 'missions', 'settings/plan', 'settings/activity', 'settings/payments', 'price-lists', 'items?low=1', 'payments?direction=in'] as $path) {
            $this->getJson("/api/v1/{$path}")->assertOk();
        }
        $this->getJson('/api/v1/reorder')->assertJsonPath('0.suggested', 50);
        $this->getJson("/api/v1/day-close?branch_id={$owner->branch_id}")->assertOk();
        $this->postJson('/api/v1/day-close', ['branch_id' => $owner->branch_id, 'date' => now()->toDateString(), 'counted_cash' => 0])->assertCreated();
        $this->postJson('/api/v1/day-close', ['branch_id' => $owner->branch_id, 'date' => now()->toDateString(), 'counted_cash' => 0])->assertStatus(422);
    }

    public function test_payment_link_and_signed_webhook_match_once(): void
    {
        config(['services.collections.secret' => 'test-secret']);
        $owner = $this->company();
        $this->putJson('/api/v1/settings/company', ['settings' => ['upi_id' => 'shop@upi']])->assertOk();
        $item = $this->item(['tax_rate' => 0]);
        $this->opening($item, 5);
        $invoice = $this->doc('invoice', [['item_id' => $item, 'qty' => 1]], ['party_id' => $this->party()])->assertCreated();
        $link = $this->postJson("/api/v1/documents/{$invoice->json('id')}/payment-link")->assertOk()->json();
        $this->assertStringStartsWith('upi://pay?', $link['upi']);
        app('auth')->forgetGuards();
        $this->getJson("/api/v1/public/pay/{$link['token']}")->assertOk()->assertJsonPath('amount', 100);
        $this->getJson('/api/v1/public/pay/nope')->assertNotFound();

        $body = ['reference' => 'UTR1', 'amount' => 100, 'narration' => 'for '.$invoice->json('number')];
        $url = "/api/v1/webhooks/collections/{$owner->company_id}";
        $this->postJson($url, $body, ['X-Signature' => 'bad'])->assertUnauthorized();
        $signature = hash_hmac('sha256', json_encode($body), CollectionController::webhookSecret($owner->company_id));
        $this->postJson($url, $body, ['X-Signature' => $signature])->assertOk()->assertJsonPath('status', 'matched');
        $this->postJson($url, $body, ['X-Signature' => $signature])->assertOk();

        $this->as($owner);
        $this->assertSame(1, $this->getJson('/api/v1/payments?direction=in')->json('total'));
        $this->getJson("/api/v1/documents/{$invoice->json('id')}")->assertJsonPath('status', 'paid');
    }

    public function test_csv_import_is_all_or_nothing(): void
    {
        $this->company();
        $import = fn (string $csv) => $this->post('/api/v1/settings/import/items', ['file' => UploadedFile::fake()->createWithContent('items.csv', $csv)]);

        $import("sku,name,sale_price\nA1,Good,10\nA2,,5\n")->assertStatus(422);
        $this->assertSame(0, $this->getJson('/api/v1/items')->json('total'));
        $import("sku,name,sale_price\nA1,Good,10\nA2,Also good,5\n")->assertOk()->assertJsonPath('imported', 2);
        $import("sku,name,sale_price\nA1,Renamed,12\n")->assertOk();
        $this->assertSame(2, $this->getJson('/api/v1/items')->json('total'));
    }
}
