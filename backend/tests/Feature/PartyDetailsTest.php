<?php

namespace Tests\Feature;

use Tests\TestCase;

class PartyDetailsTest extends TestCase
{
    public function test_ids_are_given_automatically_and_details_are_kept(): void
    {
        $this->company();
        $first = $this->party('customer');
        $second = $this->party('customer');
        $vendor = $this->party('supplier');

        $this->assertSame('CUS-0001', $this->getJson("/api/v1/parties/{$first}")->json('code'));
        $this->assertSame('CUS-0002', $this->getJson("/api/v1/parties/{$second}")->json('code'));
        $this->assertSame('VEN-0001', $this->getJson("/api/v1/parties/{$vendor}")->json('code'));

        // The ID cannot be chosen or changed by the browser.
        $this->putJson("/api/v1/parties/{$first}", [
            'code' => 'CUS-9999', 'pan_number' => 'abcde1234f', 'ifsc_code' => 'sbin0001234', 'account_number' => '123456789012',
            'city' => 'Coimbatore', 'pin_code' => '641001', 'shipping_address' => '2 Mill Road', 'shipping_pin_code' => '641002',
        ])->assertOk();
        $saved = $this->getJson("/api/v1/parties/{$first}")->json();
        $this->assertSame(['CUS-0001', 'ABCDE1234F', 'SBIN0001234', '2 Mill Road'], [$saved['code'], $saved['pan_number'], $saved['ifsc_code'], $saved['shipping_address']]);
        $this->assertSame('CUS-0001', $this->getJson('/api/v1/parties?type=customer&q=CUS-0001')->json('data.0.code'));

        $this->putJson("/api/v1/parties/{$first}", ['pan_number' => 'WRONG', 'ifsc_code' => '1234', 'pin_code' => '12'])
            ->assertStatus(422)->assertJsonValidationErrors(['pan_number', 'ifsc_code', 'pin_code']);
    }
}
