<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('items', function (Blueprint $t) {
            $t->id();
            $t->foreignId('company_id')->constrained()->cascadeOnDelete();
            $t->string('sku', 40);
            $t->string('name');
            $t->string('category', 80)->nullable();
            $t->string('unit', 15)->default('pcs');
            $t->string('hsn', 10)->nullable();
            $t->decimal('tax_rate', 5, 2)->default(18);
            $t->decimal('sale_price', 14, 2)->default(0);
            $t->decimal('purchase_price', 14, 2)->default(0);
            $t->decimal('avg_cost', 14, 4)->default(0);
            $t->decimal('reorder_level', 14, 3)->default(0);
            $t->decimal('reorder_qty', 14, 3)->default(0);
            $t->string('barcode', 40)->nullable();
            $t->boolean('track_batch')->default(false);
            $t->boolean('is_kit')->default(false);
            $t->boolean('is_active')->default(true);
            $t->timestamps();
            $t->unique(['company_id', 'sku']);
            $t->unique(['company_id', 'barcode']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('items');
    }
};
