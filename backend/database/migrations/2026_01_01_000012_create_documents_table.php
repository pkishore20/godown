<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('documents', function (Blueprint $t) {
            $t->id();
            $t->foreignId('company_id')->constrained()->cascadeOnDelete();
            $t->foreignId('branch_id')->constrained()->restrictOnDelete();
            $t->foreignId('warehouse_id')->constrained()->restrictOnDelete();
            $t->foreignId('party_id')->nullable()->constrained()->restrictOnDelete();
            $t->string('type', 20);
            $t->string('number', 30);
            $t->string('status', 20);
            $t->date('date');
            $t->date('due_date')->nullable();
            $t->foreignId('source_id')->nullable()->constrained('documents')->restrictOnDelete();
            $t->string('party_ref', 60)->nullable();
            $t->string('place_of_supply', 2);
            $t->decimal('subtotal', 14, 2)->default(0);
            $t->decimal('discount', 14, 2)->default(0);
            $t->decimal('taxable', 14, 2)->default(0);
            $t->decimal('cgst', 14, 2)->default(0);
            $t->decimal('sgst', 14, 2)->default(0);
            $t->decimal('igst', 14, 2)->default(0);
            $t->decimal('round_off', 14, 2)->default(0);
            $t->decimal('total', 14, 2)->default(0);
            $t->decimal('settled', 14, 2)->default(0);
            $t->string('notes', 1000)->nullable();
            $t->jsonb('meta')->nullable();
            $t->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamps();
            $t->unique(['company_id', 'type', 'number']);
            $t->index(['company_id', 'type', 'date']);
            $t->index(['company_id', 'party_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('documents');
    }
};
