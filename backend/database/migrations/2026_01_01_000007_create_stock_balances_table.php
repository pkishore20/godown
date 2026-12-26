<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('stock_balances', function (Blueprint $t) {
            $t->id();
            $t->foreignId('company_id')->constrained()->cascadeOnDelete();
            $t->foreignId('warehouse_id')->constrained()->restrictOnDelete();
            $t->foreignId('item_id')->constrained()->restrictOnDelete();
            $t->foreignId('batch_id')->nullable()->constrained()->restrictOnDelete();
            $t->decimal('qty', 14, 3)->default(0);
            // batch_id is nullable and NULLs never collide in a unique index, so index a non-null copy.
            $t->unsignedBigInteger('batch_key')->storedAs('coalesce(batch_id, 0)');
            $t->unique(['warehouse_id', 'item_id', 'batch_key'], 'stock_balances_key');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('stock_balances');
    }
};
