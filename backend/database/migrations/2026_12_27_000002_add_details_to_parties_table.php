<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('parties', function (Blueprint $t) {
            $t->string('code', 20)->nullable();
            $t->string('pan_number', 10)->nullable();
            $t->string('bank_name', 120)->nullable();
            $t->string('bank_branch', 120)->nullable();
            $t->string('account_number', 30)->nullable();
            $t->string('ifsc_code', 11)->nullable();
            $t->string('city', 80)->nullable();
            $t->string('pin_code', 6)->nullable();
            $t->string('shipping_address', 500)->nullable();
            $t->string('shipping_city', 80)->nullable();
            $t->string('shipping_state_code', 2)->nullable();
            $t->string('shipping_pin_code', 6)->nullable();
            $t->unique(['company_id', 'code']);
        });

        // Number the contacts that already exist, oldest first, and carry the sequence on from there.
        $last = [];
        foreach (DB::table('parties')->orderBy('id')->get(['id', 'company_id', 'type']) as $party) {
            $n = $last[$party->company_id][$party->type] = ($last[$party->company_id][$party->type] ?? 0) + 1;
            $prefix = $party->type === 'supplier' ? 'VEN' : 'CUS';
            DB::table('parties')->where('id', $party->id)->update(['code' => sprintf('%s-%04d', $prefix, $n)]);
        }
        foreach ($last as $company => $types) {
            foreach ($types as $type => $n) {
                DB::table('number_sequences')->insert(['company_id' => $company, 'type' => "code_{$type}", 'fy' => 'all', 'next' => $n + 1]);
            }
        }
    }

    public function down(): void
    {
        DB::table('number_sequences')->whereIn('type', ['code_customer', 'code_supplier'])->delete();
        Schema::table('parties', function (Blueprint $t) {
            $t->dropUnique(['company_id', 'code']);
            $t->dropColumn(['code', 'pan_number', 'bank_name', 'bank_branch', 'account_number', 'ifsc_code', 'city', 'pin_code', 'shipping_address', 'shipping_city', 'shipping_state_code', 'shipping_pin_code']);
        });
    }
};
