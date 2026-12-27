<?php

namespace Tests\Feature;

use Tests\TestCase;

class PartyActivityTest extends TestCase
{
    public function test_the_log_covers_bills_payments_and_expenses_and_hides_costs(): void
    {
        $owner = $this->company();
        $item = $this->item();
        $vendor = $this->party('supplier', ['name' => 'Ramco']);
        $this->doc('bill', [['item_id' => $item, 'qty' => 1, 'price' => 7391.37]], ['party_id' => $vendor])->assertCreated();
        $this->postJson('/api/v1/payments', ['direction' => 'out', 'party_id' => $vendor, 'amount' => 100, 'method' => 'cash'])->assertCreated();
        $expense = $this->postJson('/api/v1/accounts/expenses', ['category' => 'Freight', 'branch_id' => $this->getJson('/api/v1/branches')->json('0.id'), 'vendor' => 'ramco', 'amount' => 55, 'method' => 'cash', 'date' => now()->toDateString()])->assertSuccessful()->json('id');

        $titles = implode('|', collect($this->getJson("/api/v1/parties/{$vendor}/activity")->assertOk()->json())->pluck('title')->all());
        foreach (['Vendor added', 'Bill ', 'made', 'Expense created: Freight'] as $part) {
            $this->assertStringContainsString($part, $titles);
        }
        $this->deleteJson("/api/v1/accounts/expenses/{$expense}")->assertSuccessful();
        $this->assertStringContainsString('Expense deleted', $this->getJson("/api/v1/parties/{$vendor}/activity")->getContent());

        // The warehouse sees what happened, without amounts, payments or expenses.
        $this->as($this->role($owner, 'warehouse'));
        $body = $this->getJson("/api/v1/parties/{$vendor}/activity")->assertOk()->getContent();
        $this->assertDoesNotMatchRegularExpression('/7,?391|8,?72[12]|Amount|Payment|Freight/', str_replace('Expense deleted', '', $body));

        app('auth')->forgetGuards();
        $this->company('other@test.dev');
        $this->getJson("/api/v1/parties/{$vendor}/activity")->assertNotFound();
    }
}
