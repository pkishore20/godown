<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('collections', function (Blueprint $t) {
            $t->id();
            $t->foreignId('company_id')->constrained()->cascadeOnDelete();
            $t->string('reference', 80);
            $t->decimal('amount', 14, 2);
            $t->date('date');
            $t->string('narration', 255)->nullable();
            $t->foreignId('payment_id')->nullable()->constrained()->nullOnDelete();
            $t->string('status', 12)->default('unmatched');
            $t->timestamps();
            $t->unique(['company_id', 'reference']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('collections');
    }
};
