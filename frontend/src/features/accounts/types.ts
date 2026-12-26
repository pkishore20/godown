import type { Named } from "@/shared/types";

export type AccountsOverview = {
    sales: number;
    purchases: number;
    cost_of_goods: number;
    gross_profit: number;
    expenses: number;
    net_profit: number;
    receivable: number;
    payable: number;
    collected: number;
    paid_out: number;
};

export type Expense = {
    id: number;
    date: string;
    category: string;
    vendor: string | null;
    amount: number;
    tax_amount: number;
    method: string;
    branch_id: number;
    branch?: Named;
    notes: string | null;
};

export type TaxSplit = { taxable: number; cgst: number; sgst: number; igst: number };
export type GstInvoice = TaxSplit & { number: string; date: string; party: string; gstin: string | null; total: number };
export type GstReturns = {
    gstr1: {
        b2b: GstInvoice[];
        b2c: TaxSplit;
        credit_notes: GstInvoice[];
        hsn: { hsn: string; tax_rate: number; qty: number; taxable: number; tax: number }[];
    };
    gstr3b: { outward: TaxSplit; itc: TaxSplit; payable: Omit<TaxSplit, "taxable"> };
};

export type Valuation = {
    total_value: number;
    total_retail: number;
    rows: { item_id: number; sku: string; name: string; on_hand: number; avg_cost: number; value: number }[];
};
