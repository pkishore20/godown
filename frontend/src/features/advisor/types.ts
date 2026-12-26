import type { Named } from "@/shared/types";

export type Decision = { key: string; kind: string; severity: string; title: string; detail: string; link: string; value: number };
export type TrustScore = { score: number; parts: { label: string; score: number; max: number; hint: string }[] };
export type Mission = {
    id: number;
    title: string;
    assignee_id: number | null;
    assignee: Named | null;
    due_date: string | null;
    target: number;
    progress: number;
};

export type DayClose = { id: number; date: string; counted_cash: number; variance: number; notes: string | null };
export type DaySheet = {
    date: string;
    cash_in: number;
    cash_paid: number;
    cash_expenses: number;
    expected_cash: number;
    closed: DayClose | null;
    history: DayClose[];
};
export type NewDayClose = { branch_id: number; date: string; counted_cash: number; notes?: string };

export type Leaks = {
    below_cost: { id: number; number: string; name: string; loss: number }[];
    heavy_discounts: { id: number; number: string; description: string; discount_pct: number }[];
    stock_written_off: { id: number; created_at: string; qty: number; item: Named; user: Named | null }[];
    cash_short: DayClose[];
    cancelled: { id: number; number: string; total: number; meta: { cancel_reason?: string } | null }[];
};
