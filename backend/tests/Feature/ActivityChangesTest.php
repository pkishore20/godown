<?php

namespace Tests\Feature;

use Tests\TestCase;

class ActivityChangesTest extends TestCase
{
    public function test_an_edit_records_field_old_value_and_new_value(): void
    {
        $this->company();
        $id = $this->party('customer', ['name' => 'Kumar Stores', 'phone' => '9000000001']);

        $this->putJson("/api/v1/parties/{$id}", ['name' => 'Kumar Stores', 'phone' => '9000000002', 'city' => 'Chennai'])->assertOk();

        $entry = collect($this->getJson("/api/v1/parties/{$id}/activity")->assertOk()->json())->firstWhere('title', 'Customer details updated');
        $this->assertSame(
            [['field' => 'Phone', 'old' => '9000000001', 'new' => '9000000002'], ['field' => 'City', 'old' => null, 'new' => 'Chennai']],
            collect($entry['changes'])->sortBy('field')->sortByDesc(fn ($c) => $c['field'] === 'Phone')->values()->all(),
        );
        // The unchanged name is not listed.
        $this->assertNotContains('Name', collect($entry['changes'])->pluck('field')->all());
    }

    public function test_an_item_cost_change_is_hidden_from_roles_without_cost_access(): void
    {
        $owner = $this->company();
        $item = $this->item(['purchase_price' => 100, 'sale_price' => 150]);
        $this->putJson("/api/v1/items/{$item}", ['name' => 'Renamed', 'purchase_price' => 120, 'sale_price' => 150])->assertOk();

        $owners = $this->getJson('/api/v1/settings/activity')->assertOk()->json('data.0.changes');
        $this->assertContains('Purchase price', collect($owners)->pluck('field')->all());

        $manager = $this->role($owner, 'manager');
        $this->as($manager);
        $body = $this->getJson('/api/v1/settings/activity');
        if ($body->status() === 200) {
            $this->assertStringNotContainsString('Purchase price', $body->getContent());
        }
    }
}
