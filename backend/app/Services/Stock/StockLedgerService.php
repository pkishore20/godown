<?php

namespace App\Services\Stock;

use App\Exceptions\RuleViolationException;
use App\Models\Company;
use App\Models\Item;
use App\Models\StockMovement;
use App\Support\Tenant;
use Illuminate\Support\Facades\DB;

/** The only code allowed to change stock. */
class StockLedgerService
{
    public function __construct(private Tenant $tenant) {}

    /** Moves $qty (signed, in base units) and returns the unit cost applied. */
    public function move(Item $item, int $warehouseId, float $qty, string $reason, ?int $batchId = null, ?float $unitCost = null, ?string $refType = null, ?int $refId = null, ?string $note = null): float
    {
        $qty = round($qty, 3);
        if ($qty == 0.0) {
            return (float) $item->avg_cost;
        }
        if ($item->is_kit) {
            return $this->moveKit($item, $warehouseId, $qty, $reason, $refType, $refId, $note);
        }
        if ($item->track_batch && $batchId === null) {
            throw new RuleViolationException("{$item->name} is batch tracked: choose a batch.");
        }

        return DB::transaction(function () use ($item, $warehouseId, $qty, $reason, $batchId, $unitCost, $refType, $refId, $note) {
            // Lock the item first so balance and average cost stay consistent under concurrency.
            $locked = Item::whereKey($item->id)->lockForUpdate()->firstOrFail();
            $companyId = $this->tenant->id();

            DB::table('stock_balances')->upsert(
                [['company_id' => $companyId, 'warehouse_id' => $warehouseId, 'item_id' => $locked->id, 'batch_id' => $batchId, 'qty' => $qty]],
                ['warehouse_id', 'item_id', 'batch_key'],
                ['qty' => DB::raw(sprintf('stock_balances.qty + (%.3F)', $qty))]
            );
            $balance = (float) DB::table('stock_balances')
                ->where(['warehouse_id' => $warehouseId, 'item_id' => $locked->id, 'batch_key' => $batchId ?? 0])->value('qty');

            if ($qty < 0 && $balance < -0.0005 && ! Company::findOrFail($companyId)->setting('allow_negative_stock')) {
                throw new RuleViolationException("Not enough stock of {$locked->name} (short by ".round(-$balance, 3)." {$locked->unit}).");
            }

            $cost = $unitCost ?? (float) $locked->avg_cost;
            // Weighted average changes only when new value comes in at a known cost.
            if ($qty > 0 && $unitCost !== null) {
                $before = max(0, $this->onHand($locked->id) - $qty);
                $locked->update(['avg_cost' => round(($before * $locked->avg_cost + $qty * $unitCost) / ($before + $qty), 4)]);
                $item->avg_cost = $locked->avg_cost;
            }

            StockMovement::create([
                'warehouse_id' => $warehouseId, 'item_id' => $locked->id, 'batch_id' => $batchId, 'qty' => $qty,
                'unit_cost' => $cost, 'reason' => $reason, 'ref_type' => $refType, 'ref_id' => $refId,
                'note' => $note, 'user_id' => auth()->id(),
            ]);

            return (float) $cost;
        });
    }

    private function moveKit(Item $kit, int $warehouseId, float $qty, string $reason, ?string $refType, ?int $refId, ?string $note): float
    {
        $components = $kit->components()->with('item')->get();
        if ($components->isEmpty()) {
            throw new RuleViolationException("Kit {$kit->name} has no components.");
        }

        return DB::transaction(function () use ($components, $warehouseId, $qty, $reason, $refType, $refId, $note) {
            $cost = 0;
            // Stable lock order prevents deadlocks between concurrent kit sales.
            foreach ($components->sortBy('item_id') as $c) {
                $cost += $c->qty * $this->move($c->item, $warehouseId, $qty * $c->qty, $reason, null, null, $refType, $refId, $note);
            }

            return round($cost, 4);
        });
    }

    /** Undo every movement written for a reference. */
    public function reverse(string $refType, int $refId): void
    {
        $movements = StockMovement::with('item')->where('ref_type', $refType)->where('ref_id', $refId)
            ->where('reason', '!=', 'reversal')->orderBy('item_id')->get();

        foreach ($movements as $m) {
            $this->move($m->item, $m->warehouse_id, -$m->qty, 'reversal', $m->batch_id, -$m->qty > 0 ? $m->unit_cost : null, $refType, $refId);
            if ($m->qty > 0 && in_array($m->reason, ['bill', 'goods_receipt', 'opening'], true)) {
                $this->unaverage($m->item_id, $m->qty, (float) $m->unit_cost);
            }
        }
    }

    /** Take a cancelled purchase back out of the weighted average of what remains. */
    private function unaverage(int $itemId, float $qty, float $cost): void
    {
        $item = Item::whereKey($itemId)->lockForUpdate()->firstOrFail();
        $left = $this->onHand($itemId);
        $value = ($left + $qty) * $item->avg_cost - $qty * $cost;
        // Nothing left, or sales since then make the sum meaningless: keep the current figure.
        if ($left > 0 && $value > 0) {
            $item->update(['avg_cost' => round($value / $left, 4)]);
        }
    }

    public function onHand(int $itemId, ?int $warehouseId = null): float
    {
        return (float) DB::table('stock_balances')->where('company_id', $this->tenant->id())->where('item_id', $itemId)
            ->when($warehouseId, fn ($q) => $q->where('warehouse_id', $warehouseId))->sum('qty');
    }
}
