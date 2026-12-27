<?php

namespace Tests\Feature;

use Tests\TestCase;

class DashboardWidgetsTest extends TestCase
{
    public function test_inventory_figures_follow_the_stock(): void
    {
        $this->company();
        $item = $this->item(['reorder_level' => 20, 'category' => 'Pipes']);
        $this->item();
        $this->opening($item, 10);
        $this->doc('invoice', [['item_id' => $item, 'qty' => 4]], ['party_id' => $this->party()])->assertCreated();

        $data = $this->getJson('/api/v1/dashboard/inventory?days=7')->assertOk()->json();
        $this->assertSame(2, $data['items']);
        $this->assertEquals(6, $data['units']);
        $this->assertEquals(360, $data['value']);
        $this->assertSame([1, 1], [$data['low'], $data['out']]);
        $this->assertCount(7, $data['movement']);
        $this->assertEquals([10, 4], [$data['movement'][6]['in'], $data['movement'][6]['out']]);
        $this->assertSame('Pipes', $data['categories'][0]['label']);
        $this->getJson('/api/v1/dashboard/inventory?days=900')->assertUnprocessable();
    }

    public function test_inventory_shows_only_the_signed_in_company(): void
    {
        $this->company();
        $this->opening($this->item(), 5);

        app('auth')->forgetGuards();
        $this->company('b@test.dev');

        $data = $this->getJson('/api/v1/dashboard/inventory')->json();
        $this->assertSame(0, $data['items']);
        $this->assertSame([], $data['recent']);
        $this->assertEquals(0, $data['value']);
    }

    public function test_lists_filter_total_and_export(): void
    {
        $this->company();
        $item = $this->item(['tax_rate' => 0]);
        $this->opening($item, 10);
        $customer = $this->party();
        $this->doc('invoice', [['item_id' => $item, 'qty' => 2]], ['party_id' => $customer])->assertCreated();
        $later = now()->addDay()->toDateString();

        $this->assertEquals(200, $this->getJson('/api/v1/documents/summary?type=invoice')->json('total'));
        $this->assertSame(0, $this->getJson("/api/v1/documents/summary?type=invoice&from={$later}")->json('count'));
        $this->assertStringContainsString(',200', $this->get('/api/v1/documents?type=invoice&format=csv')->streamedContent());
        $this->assertStringContainsString('sku,name', $this->get('/api/v1/items?format=csv')->streamedContent());
        $this->assertStringContainsString('name', $this->get('/api/v1/parties?type=customer&format=csv')->streamedContent());
        $this->getJson('/api/v1/documents?type=invoice&from=yesterday')->assertUnprocessable();
    }
}
