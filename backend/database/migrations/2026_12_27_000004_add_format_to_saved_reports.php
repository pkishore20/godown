<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('saved_reports', function (Blueprint $t) {
            $t->string('format', 4)->default('csv');
        });
    }

    public function down(): void
    {
        Schema::table('saved_reports', function (Blueprint $t) {
            $t->dropColumn('format');
        });
    }
};
