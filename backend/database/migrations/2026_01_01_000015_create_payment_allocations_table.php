<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('payment_allocations', function (Blueprint $t) {
            $t->id();
            $t->foreignId('company_id')->constrained()->cascadeOnDelete();
            $t->foreignId('payment_id')->constrained()->cascadeOnDelete();
            $t->foreignId('document_id')->constrained()->restrictOnDelete();
            $t->decimal('amount', 14, 2);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('payment_allocations');
    }
};
