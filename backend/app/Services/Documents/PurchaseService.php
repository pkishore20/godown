<?php

namespace App\Services\Documents;

use App\Enums\DocType;
use App\Models\Document;
use App\Models\Item;
use Illuminate\Support\Collection;

/** What to buy, and whether a bill agrees with what was ordered. */
class PurchaseService
{
    /** Three-way match: bill against the order or receipt it came from. */
    public function match(Document $bill): Collection
    {
        return $bill->lines->map(function ($line) use ($bill) {
            $src = $bill->source?->lines->firstWhere('id', $line->source_line_id);
            $order = $bill->source?->type === DocType::GoodsReceipt
                ? $bill->source->source?->lines->firstWhere('id', $src?->source_line_id)
                : $src;
            $received = $bill->source?->type === DocType::GoodsReceipt ? $src?->qty : null;
            $priceDiff = $order ? round($line->price - $order->price, 2) : 0;

            return [
                'item' => $line->item->name ?? $line->description, 'billed_qty' => $line->qty, 'billed_price' => $line->price,
                'ordered_qty' => $order?->qty, 'ordered_price' => $order?->price, 'received_qty' => $received,
                'price_diff' => $priceDiff,
                'ok' => $bill->source !== null && abs($priceDiff) < 0.01 && ($received === null || $line->qty <= $received),
            ];
        });
    }

    /** Items at or below reorder level, net of what is already on order. */
    public function reorder(bool $costs): Collection
    {
        return Item::where('is_active', true)->where('reorder_level', '>', 0)
            ->select('items.*')
            ->selectRaw('(select coalesce(sum(qty),0) from stock_balances b where b.item_id = items.id) as on_hand')
            ->selectRaw("(select coalesce(sum((l.qty - l.fulfilled_qty) * l.unit_factor),0) from document_lines l join documents d on d.id = l.document_id where l.item_id = items.id and d.type = 'purchase_order' and d.status in ('confirmed','partial','pending_approval')) as on_order")
            ->get()
            ->filter(fn ($i) => $i->on_hand + $i->on_order <= $i->reorder_level)
            ->map(fn ($i) => [
                'item_id' => $i->id, 'sku' => $i->sku, 'name' => $i->name, 'unit' => $i->unit, 'on_hand' => (float) $i->on_hand, 'on_order' => (float) $i->on_order,
                'reorder_level' => $i->reorder_level, 'suggested' => max($i->reorder_qty, $i->reorder_level - $i->on_hand - $i->on_order, 1), 'price' => $costs ? $i->purchase_price : null,
            ])->values();
    }
}
