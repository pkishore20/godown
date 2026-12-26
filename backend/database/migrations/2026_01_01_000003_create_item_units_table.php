<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('item_units', function (Blueprint $t) {
            $t->id();
            $t->foreignId('company_id')->constrained()->cascadeOnDelete();
            $t->foreignId('item_id')->constrained()->cascadeOnDelete();
            $t->string('unit', 15);
            $t->decimal('factor', 14, 3);
            $t->unique(['item_id', 'unit']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('item_units');
    }
};
