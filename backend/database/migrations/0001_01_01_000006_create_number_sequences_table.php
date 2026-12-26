<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('number_sequences', function (Blueprint $t) {
            $t->id();
            $t->foreignId('company_id')->constrained()->cascadeOnDelete();
            $t->string('type', 30);
            $t->string('fy', 4);
            $t->unsignedInteger('next')->default(1);
            $t->unique(['company_id', 'type', 'fy']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('number_sequences');
    }
};
