<?php

namespace App\Services\Stock;

use App\Exceptions\RuleViolationException;
use App\Models\Batch;
use App\Models\Item;
use App\Models\StockBalance;
use App\Models\StockOrder;
use App\Models\Warehouse;
use App\Services\AuditService;
use App\Services\NumberingService;
use Illuminate\Support\Facades\DB;

/** Transfers, adjustments, cycle counts and opening stock. */
class StockOrderService
{
    private const PREFIX = ['transfer' => 'TR', 'adjustment' => 'ADJ', 'count' => 'CNT', 'opening' => 'OPN'];

    public function __construct(private StockLedgerService $ledger, private NumberingService $numbering, private AuditService $audit) {}

    public function create(string $type, array $data): StockOrder
    {
        return DB::transaction(function () use ($type, $data) {
            $from = Warehouse::findOrFail($data['warehouse_id']);
            $to = null;
            if ($type === 'transfer') {
                $to = Warehouse::findOrFail($data['to_warehouse_id'] ?? 0);
                if ($to->id === $from->id) {
                    throw new RuleViolationException('Choose two different warehouses.');
                }
            }

            $order = StockOrder::create([
                'type' => $type,
                'number' => $this->numbering->next("stock_{$type}", self::PREFIX[$type]),
                'warehouse_id' => $from->id,
                'to_warehouse_id' => $to?->id,
                'status' => $type === 'count' ? 'open' : 'posted',
                'reason' => $data['reason'] ?? null,
                'created_by' => auth()->id(),
            ]);

            $lines = collect($data['lines'])->sortBy('item_id');
            // A count states what is there, so a repeated row would silently replace the first.
            if ($type === 'count' && $lines->duplicates(fn ($l) => $l['item_id'].'|'.($l['batch_id'] ?? $l['batch_no'] ?? ''))->isNotEmpty()) {
                throw new RuleViolationException('Each item and batch can appear only once in a count.');
            }
            foreach ($lines as $l) {
                $item = Item::findOrFail($l['item_id']);
                if ($item->is_kit) {
                    throw new RuleViolationException('Kits hold no stock of their own; use their components.');
                }
                $batchId = $l['batch_id'] ?? null;
                if (! $batchId && ! empty($l['batch_no'])) {
                    $batchId = Batch::firstOrCreate(['item_id' => $item->id, 'batch_no' => $l['batch_no']], ['expiry_date' => $l['expiry_date'] ?? null])->id;
                }
                if ($batchId && ! Batch::whereKey($batchId)->where('item_id', $item->id)->exists()) {
                    throw new RuleViolationException("That batch does not belong to {$item->name}.");
                }
                $qty = (float) $l['qty'];
                if (in_array($type, ['transfer', 'opening'], true) && $qty <= 0) {
                    throw new RuleViolationException('Quantity must be more than zero.');
                }
                $cost = $type === 'opening' ? (float) ($l['unit_cost'] ?? $item->purchase_price) : (float) $item->avg_cost;

                $order->lines()->create([
                    'item_id' => $item->id, 'batch_id' => $batchId, 'qty' => $qty, 'unit_cost' => $cost,
                    'expected_qty' => $type === 'count' ? $this->balance($item->id, $from->id, $batchId) : null,
                ]);

                match ($type) {
                    'transfer' => [
                        $this->ledger->move($item, $from->id, -$qty, 'transfer_out', $batchId, null, 'stock_order', $order->id),
                        $this->ledger->move($item, $to->id, $qty, 'transfer_in', $batchId, null, 'stock_order', $order->id),
                    ],
                    'adjustment' => $this->ledger->move($item, $from->id, $qty, 'adjustment', $batchId, null, 'stock_order', $order->id, $order->reason),
                    'opening' => $this->ledger->move($item, $from->id, $qty, 'opening', $batchId, $cost, 'stock_order', $order->id),
                    default => null,
                };
            }
            $this->audit->log('stock', "{$order->number} {$type}", 'stock_order', $order->id);

            return $order->load('lines.item');
        });
    }

    /** Post the difference between counted and on-hand quantities. */
    public function postCount(StockOrder $order): StockOrder
    {
        return DB::transaction(function () use ($order) {
            $order = StockOrder::whereKey($order->id)->lockForUpdate()->firstOrFail();
            if ($order->type !== 'count' || $order->status !== 'open') {
                throw new RuleViolationException('This count is already posted.');
            }
            foreach ($order->lines()->with('item')->get()->sortBy('item_id') as $line) {
                $diff = $line->qty - $this->balance($line->item_id, $order->warehouse_id, $line->batch_id);
                $this->ledger->move($line->item, $order->warehouse_id, $diff, 'count', $line->batch_id, null, 'stock_order', $order->id);
            }
            $order->update(['status' => 'posted']);
            $this->audit->log('stock', "{$order->number} count posted", 'stock_order', $order->id);

            return $order->load('lines.item');
        });
    }

    private function balance(int $itemId, int $warehouseId, ?int $batchId): float
    {
        return (float) StockBalance::where('item_id', $itemId)->where('warehouse_id', $warehouseId)
            ->where('batch_id', $batchId)->value('qty');
    }
}
