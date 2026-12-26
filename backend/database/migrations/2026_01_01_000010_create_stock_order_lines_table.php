<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('stock_order_lines', function (Blueprint $t) {
            $t->id();
            $t->foreignId('company_id')->constrained()->cascadeOnDelete();
            $t->foreignId('stock_order_id')->constrained()->cascadeOnDelete();
            $t->foreignId('item_id')->constrained()->restrictOnDelete();
            $t->foreignId('batch_id')->nullable()->constrained()->restrictOnDelete();
            $t->decimal('qty', 14, 3);
            $t->decimal('expected_qty', 14, 3)->nullable();
            $t->decimal('unit_cost', 14, 4)->default(0);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('stock_order_lines');
    }
};
