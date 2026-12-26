<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    private function tenant(Blueprint $t): void
    {
        $t->id();
        $t->foreignId('company_id')->constrained()->cascadeOnDelete();
    }

    public function up(): void
    {
        Schema::create('warehouses', function (Blueprint $t) {
            $this->tenant($t);
            $t->foreignId('branch_id')->constrained()->restrictOnDelete();
            $t->string('name');
            $t->string('code', 10);
            $t->boolean('is_active')->default(true);
            $t->timestamps();
            $t->unique(['company_id', 'code']);
        });

        Schema::create('price_lists', function (Blueprint $t) {
            $this->tenant($t);
            $t->string('name');
            $t->timestamps();
            $t->unique(['company_id', 'name']);
        });

        Schema::create('items', function (Blueprint $t) {
            $this->tenant($t);
            $t->string('sku', 40);
            $t->string('name');
            $t->string('category', 80)->nullable();
            $t->string('unit', 15)->default('pcs');
            $t->string('hsn', 10)->nullable();
            $t->decimal('tax_rate', 5, 2)->default(18);
            $t->decimal('sale_price', 14, 2)->default(0);
            $t->decimal('purchase_price', 14, 2)->default(0);
            $t->decimal('avg_cost', 14, 4)->default(0);
            $t->decimal('reorder_level', 14, 3)->default(0);
            $t->decimal('reorder_qty', 14, 3)->default(0);
            $t->string('barcode', 40)->nullable();
            $t->boolean('track_batch')->default(false);
            $t->boolean('is_kit')->default(false);
            $t->boolean('is_active')->default(true);
            $t->timestamps();
            $t->unique(['company_id', 'sku']);
            $t->unique(['company_id', 'barcode']);
        });

        Schema::create('item_units', function (Blueprint $t) {
            $this->tenant($t);
            $t->foreignId('item_id')->constrained()->cascadeOnDelete();
            $t->string('unit', 15);
            $t->decimal('factor', 14, 3);
            $t->unique(['item_id', 'unit']);
        });

        Schema::create('kit_components', function (Blueprint $t) {
            $this->tenant($t);
            $t->foreignId('kit_id')->constrained('items')->cascadeOnDelete();
            $t->foreignId('item_id')->constrained('items')->restrictOnDelete();
            $t->decimal('qty', 14, 3);
            $t->unique(['kit_id', 'item_id']);
        });

        Schema::create('price_list_items', function (Blueprint $t) {
            $this->tenant($t);
            $t->foreignId('price_list_id')->constrained()->cascadeOnDelete();
            $t->foreignId('item_id')->constrained()->cascadeOnDelete();
            $t->decimal('price', 14, 2);
            $t->unique(['price_list_id', 'item_id']);
        });

        Schema::create('batches', function (Blueprint $t) {
            $this->tenant($t);
            $t->foreignId('item_id')->constrained()->cascadeOnDelete();
            $t->string('batch_no', 40);
            $t->date('expiry_date')->nullable();
            $t->timestamps();
            $t->unique(['item_id', 'batch_no']);
        });

        Schema::create('stock_balances', function (Blueprint $t) {
            $this->tenant($t);
            $t->foreignId('warehouse_id')->constrained()->restrictOnDelete();
            $t->foreignId('item_id')->constrained()->restrictOnDelete();
            $t->foreignId('batch_id')->nullable()->constrained()->restrictOnDelete();
            $t->decimal('qty', 14, 3)->default(0);
        });
        DB::statement('CREATE UNIQUE INDEX stock_balances_key ON stock_balances (warehouse_id, item_id, batch_id) NULLS NOT DISTINCT');

        Schema::create('stock_movements', function (Blueprint $t) {
            $this->tenant($t);
            $t->foreignId('warehouse_id')->constrained()->restrictOnDelete();
            $t->foreignId('item_id')->constrained()->restrictOnDelete();
            $t->foreignId('batch_id')->nullable()->constrained()->restrictOnDelete();
            $t->decimal('qty', 14, 3);
            $t->decimal('unit_cost', 14, 4)->default(0);
            $t->string('reason', 30);
            $t->string('ref_type', 30)->nullable();
            $t->unsignedBigInteger('ref_id')->nullable();
            $t->string('note', 255)->nullable();
            $t->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $t->timestamp('created_at')->useCurrent();
            $t->index(['company_id', 'item_id', 'id']);
            $t->index(['ref_type', 'ref_id']);
        });

        Schema::create('stock_orders', function (Blueprint $t) {
            $this->tenant($t);
            $t->string('type', 15);
            $t->string('number', 30);
            $t->foreignId('warehouse_id')->constrained()->restrictOnDelete();
            $t->foreignId('to_warehouse_id')->nullable()->constrained('warehouses')->restrictOnDelete();
            $t->string('status', 15);
            $t->string('reason', 255)->nullable();
            $t->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamps();
            $t->unique(['company_id', 'type', 'number']);
        });

        Schema::create('stock_order_lines', function (Blueprint $t) {
            $this->tenant($t);
            $t->foreignId('stock_order_id')->constrained()->cascadeOnDelete();
            $t->foreignId('item_id')->constrained()->restrictOnDelete();
            $t->foreignId('batch_id')->nullable()->constrained()->restrictOnDelete();
            $t->decimal('qty', 14, 3);
            $t->decimal('expected_qty', 14, 3)->nullable();
            $t->decimal('unit_cost', 14, 4)->default(0);
        });

        Schema::create('parties', function (Blueprint $t) {
            $this->tenant($t);
            $t->string('type', 10);
            $t->string('name');
            $t->string('gstin', 15)->nullable();
            $t->string('state_code', 2)->nullable();
            $t->string('phone', 20)->nullable();
            $t->string('email')->nullable();
            $t->string('address', 500)->nullable();
            $t->decimal('credit_limit', 14, 2)->default(0);
            $t->unsignedSmallInteger('payment_terms_days')->default(0);
            $t->foreignId('price_list_id')->nullable()->constrained()->nullOnDelete();
            $t->decimal('opening_balance', 14, 2)->default(0);
            $t->boolean('is_active')->default(true);
            $t->timestamps();
            $t->index(['company_id', 'type', 'name']);
        });

        Schema::create('documents', function (Blueprint $t) {
            $this->tenant($t);
            $t->foreignId('branch_id')->constrained()->restrictOnDelete();
            $t->foreignId('warehouse_id')->constrained()->restrictOnDelete();
            $t->foreignId('party_id')->nullable()->constrained()->restrictOnDelete();
            $t->string('type', 20);
            $t->string('number', 30);
            $t->string('status', 20);
            $t->date('date');
            $t->date('due_date')->nullable();
            $t->foreignId('source_id')->nullable()->constrained('documents')->restrictOnDelete();
            $t->string('party_ref', 60)->nullable();
            $t->string('place_of_supply', 2);
            $t->decimal('subtotal', 14, 2)->default(0);
            $t->decimal('discount', 14, 2)->default(0);
            $t->decimal('taxable', 14, 2)->default(0);
            $t->decimal('cgst', 14, 2)->default(0);
            $t->decimal('sgst', 14, 2)->default(0);
            $t->decimal('igst', 14, 2)->default(0);
            $t->decimal('round_off', 14, 2)->default(0);
            $t->decimal('total', 14, 2)->default(0);
            $t->decimal('settled', 14, 2)->default(0);
            $t->string('notes', 1000)->nullable();
            $t->jsonb('meta')->nullable();
            $t->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamps();
            $t->unique(['company_id', 'type', 'number']);
            $t->index(['company_id', 'type', 'date']);
            $t->index(['company_id', 'party_id']);
        });

        Schema::create('document_lines', function (Blueprint $t) {
            $this->tenant($t);
            $t->foreignId('document_id')->constrained()->cascadeOnDelete();
            $t->foreignId('item_id')->constrained()->restrictOnDelete();
            $t->foreignId('batch_id')->nullable()->constrained()->restrictOnDelete();
            $t->foreignId('source_line_id')->nullable()->constrained('document_lines')->nullOnDelete();
            $t->string('description');
            $t->decimal('qty', 14, 3);
            $t->string('unit', 15);
            $t->decimal('unit_factor', 14, 3)->default(1);
            $t->decimal('price', 14, 2);
            $t->decimal('discount_pct', 5, 2)->default(0);
            $t->decimal('tax_rate', 5, 2)->default(0);
            $t->decimal('taxable', 14, 2);
            $t->decimal('tax_amount', 14, 2);
            $t->decimal('total', 14, 2);
            $t->decimal('unit_cost', 14, 4)->default(0);
            $t->decimal('fulfilled_qty', 14, 3)->default(0);
        });

        Schema::create('payments', function (Blueprint $t) {
            $this->tenant($t);
            // Null for walk-in counter sales.
            $t->foreignId('party_id')->nullable()->constrained()->restrictOnDelete();
            $t->string('direction', 3);
            $t->string('number', 30);
            $t->date('date');
            $t->decimal('amount', 14, 2);
            $t->string('method', 20);
            $t->string('reference', 80)->nullable();
            $t->string('notes', 500)->nullable();
            $t->string('status', 10)->default('posted');
            $t->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamps();
            $t->unique(['company_id', 'direction', 'number']);
        });

        Schema::create('payment_allocations', function (Blueprint $t) {
            $this->tenant($t);
            $t->foreignId('payment_id')->constrained()->cascadeOnDelete();
            $t->foreignId('document_id')->constrained()->restrictOnDelete();
            $t->decimal('amount', 14, 2);
        });

        Schema::create('expenses', function (Blueprint $t) {
            $this->tenant($t);
            $t->foreignId('branch_id')->constrained()->restrictOnDelete();
            $t->date('date');
            $t->string('category', 60);
            $t->string('vendor')->nullable();
            $t->decimal('amount', 14, 2);
            $t->decimal('tax_amount', 14, 2)->default(0);
            $t->string('method', 20);
            $t->string('notes', 500)->nullable();
            $t->timestamps();
            $t->index(['company_id', 'date']);
        });

        Schema::create('day_closes', function (Blueprint $t) {
            $this->tenant($t);
            $t->foreignId('branch_id')->constrained()->cascadeOnDelete();
            $t->date('date');
            $t->decimal('expected_cash', 14, 2);
            $t->decimal('counted_cash', 14, 2);
            $t->decimal('variance', 14, 2);
            $t->string('notes', 500)->nullable();
            $t->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $t->timestamps();
            $t->unique(['branch_id', 'date']);
        });

        Schema::create('missions', function (Blueprint $t) {
            $this->tenant($t);
            $t->string('title');
            $t->foreignId('assignee_id')->nullable()->constrained('users')->nullOnDelete();
            $t->date('due_date')->nullable();
            $t->unsignedInteger('target')->default(1);
            $t->unsignedInteger('progress')->default(0);
            $t->timestamps();
        });

        Schema::create('decisions', function (Blueprint $t) {
            $this->tenant($t);
            $t->string('key', 80);
            $t->string('state', 10);
            $t->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $t->timestamps();
            $t->unique(['company_id', 'key']);
        });

        Schema::create('payment_links', function (Blueprint $t) {
            $this->tenant($t);
            $t->foreignId('document_id')->constrained()->cascadeOnDelete();
            $t->string('token', 48)->unique();
            $t->decimal('amount', 14, 2);
            $t->string('status', 10)->default('open');
            $t->timestamp('expires_at');
            $t->timestamps();
        });

        Schema::create('collections', function (Blueprint $t) {
            $this->tenant($t);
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
        foreach (['collections', 'payment_links', 'decisions', 'missions', 'day_closes', 'expenses', 'payment_allocations',
            'payments', 'document_lines', 'documents', 'parties', 'stock_order_lines', 'stock_orders', 'stock_movements',
            'stock_balances', 'batches', 'price_list_items', 'kit_components', 'item_units', 'items', 'price_lists', 'warehouses'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
