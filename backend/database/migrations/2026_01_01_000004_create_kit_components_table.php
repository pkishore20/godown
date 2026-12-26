<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('kit_components', function (Blueprint $t) {
            $t->id();
            $t->foreignId('company_id')->constrained()->cascadeOnDelete();
            $t->foreignId('kit_id')->constrained('items')->cascadeOnDelete();
            $t->foreignId('item_id')->constrained('items')->restrictOnDelete();
            $t->decimal('qty', 14, 3);
            $t->unique(['kit_id', 'item_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('kit_components');
    }
};
