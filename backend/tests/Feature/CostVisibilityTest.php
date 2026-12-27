<?php

namespace Tests\Feature;

use Tests\TestCase;

class CostVisibilityTest extends TestCase
{
    /** Distinctive cost, so a leak anywhere in a response body is easy to spot. */
    private const COST = 7391.37;

    public function test_sales_and_warehouse_staff_never_receive_purchase_costs(): void
    {
        $owner = $this->company();
        $item = $this->item(['purchase_price' => self::COST, 'sale_price' => 9000, 'reorder_level' => 50]);
        $this->opening($item, 2, self::COST);
        $supplier = $this->party('supplier');
        $line = [['item_id' => $item, 'qty' => 1, 'price' => self::COST]];
        $order = $this->doc('purchase_order', $line, ['party_id' => $supplier])->assertCreated()->json('id');
        $bill = $this->doc('bill', $line, ['party_id' => $supplier])->assertCreated()->json('id');
        $invoice = $this->doc('invoice', [['item_id' => $item, 'qty' => 1]])->assertCreated()->json('id');
        $count = $this->postJson('/api/v1/stock-orders', ['type' => 'count', 'warehouse_id' => $this->warehouseId(), 'lines' => [['item_id' => $item, 'qty' => 2]]])->json('id');

        $shared = ['items', "items/{$item}", "items/{$item}/ledger", 'stock', 'stock-orders', "stock-orders/{$count}", 'warehouses', 'dashboard', 'action-centre', "documents/{$invoice}", 'reports/stock-summary', 'search?q=Item', 'dashboard/inventory', 'items?format=csv'];
        $purchaseSide = ['documents?type=purchase_order', 'documents?type=bill', "documents/{$order}", "documents/{$bill}", 'parties?type=supplier', "parties/{$supplier}", 'reorder', 'search?q=BILL', 'search?q=PO', 'documents/summary?type=bill', 'documents?type=bill&format=csv', 'parties?type=supplier&format=csv'];
        $leaks = [];

        foreach (['sales', 'warehouse'] as $role) {
            $this->as($this->role($owner, $role));
            foreach ([...$shared, ...($role === 'warehouse' ? $purchaseSide : [])] as $path) {
                $body = $this->get("/api/v1/{$path}")->assertOk();
                $body = str_contains($path, 'format=csv') ? $body->streamedContent() : $body->getContent();
                // 7391.37 alone, with GST (8721.82), or doubled for stock on hand (14782.74).
                if (preg_match('/7391\.37|8721|8722|14782/', $body) || preg_match('/"(avg_cost|purchase_price|unit_cost)"/', $body)) {
                    $leaks[] = "{$role}: {$path}";
                }
            }
        }
        $this->assertSame([], $leaks);

        // The warehouse user is still signed in: whole purchase-money screens are closed.
        foreach (['payments?direction=out', 'payments/summary?direction=out', 'reports/purchases-by-supplier', 'reports/payables-ageing', "documents/{$bill}/match"] as $path) {
            $this->getJson("/api/v1/{$path}")->assertForbidden();
        }
        $this->assertNotContains('payables-ageing', collect($this->getJson('/api/v1/reports')->json())->pluck('key'));
    }

    public function test_suggestion_amounts_do_not_give_cost_away(): void
    {
        $owner = $this->company();
        $low = $this->item(['purchase_price' => self::COST, 'reorder_level' => 5, 'reorder_qty' => 3]);
        $dead = $this->item(['purchase_price' => self::COST]);
        $this->opening($dead, 3, self::COST);
        $this->travel(61)->days();

        foreach (['sales', 'warehouse'] as $role) {
            $this->as($this->role($owner, $role));
            $actions = collect($this->getJson('/api/v1/dashboard')->json('actions'))->whereIn('kind', ['reorder', 'dead_stock']);
            $this->assertContains('dead_stock', $actions->pluck('kind'), $role);
            $this->assertEquals(0, $actions->sum('value'), $role);
            $this->assertEquals(0, collect($this->getJson('/api/v1/action-centre')->json('decisions'))->whereIn('kind', ['reorder', 'dead_stock'])->sum('value'), $role);
        }
        $this->as($owner);
        $this->assertGreaterThan(0, collect($this->getJson('/api/v1/dashboard')->json('actions'))->firstWhere('key', "dead:{$dead}")['value']);
    }

    public function test_purchase_staff_and_owners_still_see_costs(): void
    {
        $owner = $this->company();
        $item = $this->item(['purchase_price' => self::COST]);
        foreach (['purchase', 'accountant', 'manager'] as $role) {
            $this->as($this->role($owner, $role));
            $this->assertSame(self::COST, $this->getJson("/api/v1/items/{$item}")->json('purchase_price'), $role);
        }
    }
}
