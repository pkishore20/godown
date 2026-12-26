<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('expenses', function (Blueprint $t) {
            $t->id();
            $t->foreignId('company_id')->constrained()->cascadeOnDelete();
            $t->foreignId('branch_id')->constrained()->restrictOnDelete();
            $t->date('date');
            $t->string('category', 60);
            $t->string('vendor')->nullable();
            $t->decimal('amount', 14, 2);
            $t->decimal('tax_amount', 14, 2)->default(0);
            $t->string('method', 20);
            $t->string('notes', 500)->nullable();
            $t->timestamps();
            $t->index(['company_id', 'date']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('expenses');
    }
};
