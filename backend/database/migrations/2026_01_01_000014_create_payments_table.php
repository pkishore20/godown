<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('payments', function (Blueprint $t) {
            $t->id();
            $t->foreignId('company_id')->constrained()->cascadeOnDelete();
            // Null for walk-in counter sales.
            $t->foreignId('party_id')->nullable()->constrained()->restrictOnDelete();
            $t->string('direction', 3);
            $t->string('number', 30);
            $t->date('date');
            $t->decimal('amount', 14, 2);
            $t->string('method', 20);
            $t->string('reference', 80)->nullable();
            $t->string('notes', 500)->nullable();
            $t->string('status', 10)->default('posted');
            $t->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamps();
            $t->unique(['company_id', 'direction', 'number']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('payments');
    }
};
