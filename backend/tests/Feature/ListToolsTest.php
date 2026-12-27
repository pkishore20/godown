<?php

namespace Tests\Feature;

use Tests\TestCase;

class ListToolsTest extends TestCase
{
    public function test_every_list_sorts_searches_and_exports(): void
    {
        $owner = $this->company();
        $this->party('customer', ['name' => 'Bravo']);
        $this->party('customer', ['name' => 'Alpha']);
        $item = $this->item();
        $this->doc('bill', [['item_id' => $item, 'qty' => 2, 'price' => 50]], ['party_id' => $this->party('supplier')])->assertCreated();

        $names = fn (string $query) => array_column($this->getJson("/api/v1/parties?type=customer{$query}")->assertOk()->json('data'), 'name');
        $this->assertSame(['Alpha', 'Bravo'], $names('&sort=name'));
        $this->assertSame(['Bravo', 'Alpha'], $names('&sort=name&dir=desc'));
        // Newest first: Alpha was added after Bravo.
        $this->assertSame(['Alpha', 'Bravo'], $names('&sort=new'));
        $this->assertSame(['Alpha', 'Bravo'], $names('&sort=company_id;drop'));

        foreach (['parties?type=customer', 'documents?type=bill', 'items?x=1', 'payments?direction=in', 'collections?x=1', 'stock?x=1', 'stock-orders?x=1',
            "items/{$item}/ledger?x=1", 'batches?x=1', 'accounts/expenses?x=1', 'settings/activity?x=1', 'reports/saved?x=1', 'reports/low-stock?x=1'] as $path) {
            foreach (['new' => 'csv', 'date' => 'xlsx', 'name' => 'pdf'] as $sort => $format) {
                $response = $this->get("/api/v1/{$path}&sort={$sort}&q=&format={$format}");
                $this->assertSame(200, $response->getStatusCode(), "{$path} {$format}");
                $this->assertStringContainsString(".{$format}", $response->headers->get('content-disposition'), $path);
            }
            $this->getJson("/api/v1/{$path}&sort=new&q=a")->assertOk();
        }

        $this->post('/api/v1/exports', ['name' => 'users', 'format' => 'xlsx', 'rows' => [['Name'], ['=cmd']]])->assertOk();

        $today = now()->toDateString();
        $cards = $this->getJson('/api/v1/dashboard/cards')->assertOk()->json();
        $this->assertCount(22, $cards);
        foreach ($cards as $card) {
            $this->getJson("/api/v1/dashboard/cards/{$card['key']}?from={$today}&to={$today}")->assertOk();
        }
        $this->assertSame(100.0 * 1.18, (float) $this->getJson("/api/v1/dashboard/cards/purchases?from={$today}&to={$today}")->json('value'));
        $this->assertSame(2.0, (float) $this->getJson("/api/v1/dashboard/cards/stock-in?from={$today}&to={$today}")->json('value'));

        // Warehouse staff get no money cards, and cannot sort purchases by amount.
        $this->as($this->role($owner, 'warehouse'));
        $keys = array_column($this->getJson('/api/v1/dashboard/cards')->json(), 'key');
        $this->assertNotContains('purchases', $keys);
        $this->getJson("/api/v1/dashboard/cards/purchases?from={$today}&to={$today}")->assertForbidden();
    }
}
