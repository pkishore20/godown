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
