import type { Decision } from "@/features/advisor/types";
import type { Doc } from "@/features/documents/types";

/** Figures a role may not see arrive as null. */
export type Dashboard = {
    sales_today: number | null;
    sales_month: number | null;
    purchases_month: number | null;
    receivable: number | null;
    stock_value: number | null;
    trend: { date: string; total: number }[];
    to_pack: number;
    approvals: number;
    to_invoice: number;
    low_stock: number;
    actions: Decision[];
};
export type BranchSummary = { id: number; name: string; sales_month: number; receivable: number; stock_value: number };
export type SetupStep = { label: string; done: boolean; link: string };
export type ActionCentre = { approvals: Doc[]; decisions: Decision[] };
export type Inventory = {
    items: number;
    units: number;
    /** At cost; null for roles that may not see it. */
    value: number | null;
    low: number;
    out: number;
    to_receive: number;
    to_dispatch: number;
    categories: { label: string; value: number }[];
    warehouses: { name: string; qty: number; value: number | null }[];
    movement: { date: string; in: number; out: number }[];
    recent: { id: number; item_id: number; qty: number; reason: string; created_at: string; item: { name: string; unit: string }; warehouse: { name: string } }[];
    attention: { id: number; name: string; sku: string; unit: string; on_hand: number; reorder_level: number }[];
    expiring: { id: number; item_id: number; batch_no: string; expiry_date: string; on_hand: number; item: { name: string; unit: string } }[];
};
