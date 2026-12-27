<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('custom_roles', function (Blueprint $t) {
            $t->id();
            $t->foreignId('company_id')->constrained()->cascadeOnDelete();
            $t->string('name', 60);
            $t->json('permissions');
            $t->timestamps();
            $t->unique(['company_id', 'name']);
        });
        Schema::table('users', function (Blueprint $t) {
            $t->foreignId('custom_role_id')->nullable()->constrained()->restrictOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $t) {
            $t->dropConstrainedForeignId('custom_role_id');
        });
        Schema::dropIfExists('custom_roles');
    }
};
