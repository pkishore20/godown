<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('saved_reports', function (Blueprint $t) {
            $t->id();
            $t->foreignId('company_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $t->string('report', 40);
            $t->string('name', 120);
            $t->date('from');
            $t->date('to');
            $t->boolean('has_costs');
            $t->unsignedInteger('size');
            $t->longText('content');
            $t->timestamp('created_at')->useCurrent();
            $t->index(['company_id', 'id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('saved_reports');
    }
};
