import type { Named } from "@/shared/types";

export type ItemUnit = { unit: string; factor: number };
export type KitComponent = { id: number; item_id: number; qty: number; item: Item };

export type Item = {
    id: number;
    sku: string;
    name: string;
    category: string | null;
    unit: string;
    hsn: string | null;
    tax_rate: number;
    sale_price: number;
    reorder_level: number;
    reorder_qty: number;
    barcode: string | null;
    track_batch: boolean;
    is_kit: boolean;
    is_active: boolean;
    on_hand: number;
    /** Left out for roles that may not see costs. */
    purchase_price?: number;
    avg_cost?: number;
};

export type Batch = { id: number; item_id: number; batch_no: string; expiry_date: string | null; on_hand: number; item: Item };
export type ItemBalance = { id: number; qty: number; warehouse: Named; batch: Batch | null };
export type ItemDetail = Item & { units: ItemUnit[]; components: KitComponent[]; batches: Batch[]; balances: ItemBalance[] };
export type LedgerRow = {
    id: number;
    created_at: string;
    reason: string;
    qty: number;
    running: number;
    warehouse: Named;
    user: Named | null;
};
export type PriceList = { id: number; name: string; prices: { id: number; item_id: number; price: number; item: Item }[] };
