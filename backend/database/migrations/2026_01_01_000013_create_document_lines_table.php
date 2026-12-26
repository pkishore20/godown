<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('document_lines', function (Blueprint $t) {
            $t->id();
            $t->foreignId('company_id')->constrained()->cascadeOnDelete();
            $t->foreignId('document_id')->constrained()->cascadeOnDelete();
            $t->foreignId('item_id')->constrained()->restrictOnDelete();
            $t->foreignId('batch_id')->nullable()->constrained()->restrictOnDelete();
            $t->foreignId('source_line_id')->nullable()->constrained('document_lines')->nullOnDelete();
            $t->string('description');
            $t->decimal('qty', 14, 3);
            $t->string('unit', 15);
            $t->decimal('unit_factor', 14, 3)->default(1);
            $t->decimal('price', 14, 2);
            $t->decimal('discount_pct', 5, 2)->default(0);
            $t->decimal('tax_rate', 5, 2)->default(0);
            $t->decimal('taxable', 14, 2);
            $t->decimal('tax_amount', 14, 2);
            $t->decimal('total', 14, 2);
            $t->decimal('unit_cost', 14, 4)->default(0);
            $t->decimal('fulfilled_qty', 14, 3)->default(0);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('document_lines');
    }
};
