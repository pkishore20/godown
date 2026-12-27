<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('documents', function (Blueprint $t) {
            $t->decimal('shipping', 14, 2)->default(0);
        });
        Schema::table('document_lines', function (Blueprint $t) {
            // A line typed by hand has no item, and so never moves stock.
            $t->unsignedBigInteger('item_id')->nullable()->change();
            // Discounts are entered in rupees; six places bring the same rupees back.
            $t->decimal('discount_pct', 9, 6)->default(0)->change();
        });
    }

    public function down(): void
    {
        Schema::table('documents', function (Blueprint $t) {
            $t->dropColumn('shipping');
        });
    }
};
