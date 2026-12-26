<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('batches', function (Blueprint $t) {
            $t->id();
            $t->foreignId('company_id')->constrained()->cascadeOnDelete();
            $t->foreignId('item_id')->constrained()->cascadeOnDelete();
            $t->string('batch_no', 40);
            $t->date('expiry_date')->nullable();
            $t->timestamps();
            $t->unique(['item_id', 'batch_no']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('batches');
    }
};
