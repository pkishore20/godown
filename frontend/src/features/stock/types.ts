import type { Batch, Item } from "@/features/items/types";
import type { Named } from "@/shared/types";

export type Branch = { id: number; name: string; code: string; address: string | null };
export type Warehouse = {
    id: number;
    name: string;
    code: string;
    branch_id: number;
    is_active: boolean;
    branch?: Named;
    sku_count: number;
    value?: number;
};
export type StockBalance = { id: number; item_id: number; qty: number; item: Item; warehouse: Named; batch: Batch | null };

export type StockOrderType = "transfer" | "adjustment" | "count" | "opening";
export type StockOrder = {
    id: number;
    type: StockOrderType;
    number: string;
    status: string;
    reason: string | null;
    created_at: string;
    lines_count: number;
    warehouse: Named;
    to_warehouse: Named | null;
};
export type StockOrderDetail = StockOrder & { lines: { id: number; qty: number; expected_qty: number | null; item: Item }[] };

export type NewStockOrder = {
    type: StockOrderType;
    warehouse_id: number;
    to_warehouse_id?: number;
    reason?: string;
    lines: { item_id: number; qty: number; batch_id?: number; batch_no?: string; expiry_date?: string; unit_cost?: number }[];
};
