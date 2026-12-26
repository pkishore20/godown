<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('parties', function (Blueprint $t) {
            $t->id();
            $t->foreignId('company_id')->constrained()->cascadeOnDelete();
            $t->string('type', 10);
            $t->string('name');
            $t->string('gstin', 15)->nullable();
            $t->string('state_code', 2)->nullable();
            $t->string('phone', 20)->nullable();
            $t->string('email')->nullable();
            $t->string('address', 500)->nullable();
            $t->decimal('credit_limit', 14, 2)->default(0);
            $t->unsignedSmallInteger('payment_terms_days')->default(0);
            $t->foreignId('price_list_id')->nullable()->constrained()->nullOnDelete();
            $t->decimal('opening_balance', 14, 2)->default(0);
            $t->boolean('is_active')->default(true);
            $t->timestamps();
            $t->index(['company_id', 'type', 'name']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('parties');
    }
};
