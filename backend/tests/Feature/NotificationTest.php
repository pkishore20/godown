<?php

namespace Tests\Feature;

use Tests\TestCase;

class NotificationTest extends TestCase
{
    public function test_others_work_and_alerts_show_until_deleted(): void
    {
        $owner = $this->company();
        $this->item(['reorder_level' => 5]);
        $manager = $this->role($owner, 'manager');
        $this->as($manager);
        $this->postJson('/api/v1/parties', ['type' => 'customer', 'name' => 'Ravi Traders'])->assertCreated();

        $this->as($owner);
        $rows = $this->getJson('/api/v1/notifications')->assertOk()->json('rows');
        $titles = implode('|', array_column($rows, 'title'));
        $this->assertStringContainsString('created customer Ravi Traders', $titles);
        $this->assertStringContainsString('Reorder Item', $titles);

        $this->postJson('/api/v1/notifications/dismiss', ['keys' => array_column($rows, 'key')])->assertNoContent();
        $this->assertSame([], $this->getJson('/api/v1/notifications')->json('rows'));

        // Deleting is per person, and nobody hears about their own work.
        $this->as($manager);
        $titles = implode('|', array_column($this->getJson('/api/v1/notifications')->json('rows'), 'title'));
        $this->assertStringContainsString('Reorder', $titles);
        $this->assertStringNotContainsString('Ravi Traders', $titles);
    }
}
