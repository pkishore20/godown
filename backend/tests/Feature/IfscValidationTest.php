<?php

namespace Tests\Feature;

use Tests\TestCase;

class IfscValidationTest extends TestCase
{
    public function test_only_a_well_formed_ifsc_code_is_saved(): void
    {
        $this->company();
        $id = $this->party('customer', ['name' => 'Kumar Stores']);

        // Lower case and stray spaces are tidied, not refused.
        $this->putJson("/api/v1/parties/{$id}", ['ifsc_code' => ' sbin0001234 '])->assertOk();
        $this->assertSame('SBIN0001234', $this->getJson("/api/v1/parties/{$id}")->json('ifsc_code'));

        $bad = [
            'SBIN1001234' => 'fifth character is not 0',
            'SBINO001234' => 'fifth character is the letter O',
            'SBIN000123' => 'ten characters',
            'SBIN00012345' => 'twelve characters',
            '1BIN0001234' => 'digit in the bank code',
            'SBIN0001-34' => 'punctuation in the branch code',
        ];
        foreach ($bad as $code => $why) {
            $res = $this->putJson("/api/v1/parties/{$id}", ['ifsc_code' => $code]);
            $res->assertStatus(422);
            $this->assertStringContainsString('11 characters', $res->json('errors.ifsc_code.0'), $why);
        }
        // A refused code leaves the saved one alone, and clearing it is allowed.
        $this->assertSame('SBIN0001234', $this->getJson("/api/v1/parties/{$id}")->json('ifsc_code'));
        $this->putJson("/api/v1/parties/{$id}", ['ifsc_code' => ''])->assertOk();
        $this->assertNull($this->getJson("/api/v1/parties/{$id}")->json('ifsc_code'));
    }
}
