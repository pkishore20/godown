<?php

namespace Database\Seeders;

use App\Enums\DocType;
use App\Models\Branch;
use App\Models\Company;
use App\Models\Item;
use App\Models\Party;
use App\Models\User;
use App\Models\Warehouse;
use App\Services\Documents\DocumentService;
use App\Services\Payments\PaymentService;
use App\Services\Stock\StockOrderService;
use App\Support\Tenant;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Auth;

/** Demo company for local evaluation only. Login: owner@demo.test / Demo@1234 */
class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        if (app()->isProduction()) {
            $this->command->error('The demo seeder never runs in production.');

            return;
        }

        $company = Company::create(['name' => 'Sri Murugan Traders', 'gstin' => '33ABCDE1234F1Z5', 'state_code' => '33', 'address' => '14 Godown Street, Coimbatore 641001', 'phone' => '98400 00000', 'email' => 'owner@demo.test', 'settings' => ['upi_id' => 'murugan@upi']]);
        $company->forceFill(['plan' => 'pro'])->save();

        app(Tenant::class)->run($company->id, function () use ($company) {
            $main = Branch::create(['name' => 'Coimbatore', 'code' => 'CBE']);
            $second = Branch::create(['name' => 'Erode', 'code' => 'ERD']);
            $wh = Warehouse::create(['branch_id' => $main->id, 'name' => 'Main godown', 'code' => 'WH1']);
            Warehouse::create(['branch_id' => $second->id, 'name' => 'Erode store', 'code' => 'WH2']);

            $owner = null;
            foreach (['owner' => 'Murugan', 'manager' => 'Kavitha', 'sales' => 'Arun', 'warehouse' => 'Selvam'] as $role => $name) {
                $user = new User(['name' => $name, 'email' => "{$role}@demo.test", 'password' => 'Demo@1234', 'role' => $role, 'branch_id' => $main->id]);
                $user->company_id = $company->id;
                $user->save();
                $owner ??= $user;
            }
            Auth::setUser($owner);

            $items = [];
            foreach ([
                ['PIPE-1', 'PVC pipe 1 inch', 'Plumbing', 'pcs', '3917', 18, 210, 165, 40, 100],
                ['PIPE-2', 'PVC pipe 2 inch', 'Plumbing', 'pcs', '3917', 18, 390, 310, 30, 60],
                ['ELB-1', 'Elbow joint 1 inch', 'Plumbing', 'pcs', '3917', 18, 22, 14, 200, 500],
                ['TAP-CP', 'Chrome bib tap', 'Sanitary', 'pcs', '8481', 18, 480, 340, 15, 40],
                ['CEM-50', 'Cement 50 kg', 'Building', 'bag', '2523', 28, 440, 385, 50, 200],
                ['PNT-W20', 'Wall paint white 20 L', 'Paint', 'can', '3209', 18, 3200, 2600, 5, 20],
                ['ADH-1', 'Solvent cement 100 ml', 'Plumbing', 'pcs', '3506', 18, 95, 68, 30, 100],
                ['WIRE-15', 'Copper wire 1.5 sq mm', 'Electrical', 'roll', '8544', 18, 1850, 1520, 8, 25],
            ] as [$sku, $name, $cat, $unit, $hsn, $tax, $sale, $buy, $level, $qty]) {
                $items[$sku] = Item::create(['sku' => $sku, 'name' => $name, 'category' => $cat, 'unit' => $unit, 'hsn' => $hsn, 'tax_rate' => $tax, 'sale_price' => $sale, 'purchase_price' => $buy, 'reorder_level' => $level, 'reorder_qty' => $qty, 'barcode' => '890'.str_pad((string) crc32($sku), 10, '0', STR_PAD_LEFT), 'track_batch' => $sku === 'ADH-1']);
            }
            $items['ELB-1']->units()->create(['unit' => 'box', 'factor' => 50]);

            app(StockOrderService::class)->create('opening', ['warehouse_id' => $wh->id, 'lines' => collect($items)->values()->map(fn ($i) => [
                'item_id' => $i->id, 'qty' => $i->sku === 'TAP-CP' ? 9 : $i->reorder_qty + 20,
            ] + ($i->track_batch ? ['batch_no' => 'B2611', 'expiry_date' => now()->addDays(20)->toDateString()] : []))->all()]);

            $customers = collect([['Lakshmi Hardware', '33AAAPL1111A1Z2', '33', 30], ['Cauvery Builders', '33AAAPC2222B1Z3', '33', 15], ['Nila Plumbing Works', null, '33', 0], ['Kerala Fittings', '32AAAPK3333C1Z4', '32', 30]])
                ->map(fn ($c) => Party::create(['type' => 'customer', 'name' => $c[0], 'gstin' => $c[1], 'state_code' => $c[2], 'payment_terms_days' => $c[3], 'phone' => '98'.random_int(10000000, 99999999)]));
            $supplier = Party::create(['type' => 'supplier', 'name' => 'Supreme Polymers', 'gstin' => '33AAACS4444D1Z5', 'state_code' => '33', 'payment_terms_days' => 30]);
            Party::create(['type' => 'supplier', 'name' => 'Ramco Distributors', 'state_code' => '33']);

            $docs = app(DocumentService::class);
            $skus = array_values(array_diff(array_keys($items), ['ADH-1', 'TAP-CP']));
            for ($d = 12; $d >= 0; $d--) {
                $sku = $skus[$d % count($skus)];
                $invoice = $docs->create(DocType::Invoice, ['warehouse_id' => $wh->id, 'party_id' => $customers[$d % 4]->id, 'date' => now()->subDays($d)->toDateString(),
                    'lines' => [['item_id' => $items[$sku]->id, 'qty' => $sku === 'ELB-1' ? 40 : 4]]]);
                if ($d % 3 === 0) {
                    app(PaymentService::class)->record('in', ['party_id' => $invoice->party_id, 'amount' => $invoice->total, 'method' => $d % 2 ? 'upi' : 'cash', 'date' => $invoice->date->toDateString()]);
                }
            }
            $docs->create(DocType::Quotation, ['warehouse_id' => $wh->id, 'party_id' => $customers[1]->id, 'lines' => [['item_id' => $items['CEM-50']->id, 'qty' => 60, 'discount_pct' => 4]]]);
            $docs->create(DocType::SalesOrder, ['warehouse_id' => $wh->id, 'party_id' => $customers[0]->id, 'lines' => [['item_id' => $items['PIPE-1']->id, 'qty' => 25], ['item_id' => $items['ELB-1']->id, 'qty' => 2, 'unit' => 'box', 'price' => 1050]]]);
            $po = $docs->create(DocType::PurchaseOrder, ['warehouse_id' => $wh->id, 'party_id' => $supplier->id, 'lines' => [['item_id' => $items['PIPE-2']->id, 'qty' => 50], ['item_id' => $items['ELB-1']->id, 'qty' => 300]]]);
            $docs->create(DocType::GoodsReceipt, ['warehouse_id' => $wh->id, 'party_id' => $supplier->id, 'source_id' => $po->id, 'lines' => [['item_id' => $items['PIPE-2']->id, 'qty' => 20]]]);
        });
    }
}
