import type { Batch, Item } from "@/features/items/types";
import type { Party } from "@/features/parties/types";
import type { DocType, Named, PaymentMethod } from "@/shared/types";

export type DocLink = { id: number; type: DocType; number: string; status: string; total?: number };

export type DocLine = {
    id: number;
    item_id: number | null;
    batch_id: number | null;
    description: string;
    qty: number;
    unit: string;
    fulfilled_qty: number;
    tax_rate: number;
    item: Item | null;
    batch: Batch | null;
    price: number;
    discount_pct: number;
    taxable: number;
    total: number;
};

/** One sales or purchase paper. Money is left out on purchase papers for roles that may not see costs. */
export type Doc = {
    id: number;
    type: DocType;
    number: string;
    status: string;
    date: string;
    due_date: string | null;
    party_id: number | null;
    party: Party | null;
    party_ref: string | null;
    warehouse_id: number;
    place_of_supply: string;
    notes: string | null;
    meta: { picked?: Record<string, number>; cancel_reason?: string } | null;
    taxable: number;
    cgst: number;
    sgst: number;
    igst: number;
    shipping: number;
    round_off: number;
    total: number;
    balance: number;
};

export type DocDetail = Doc & {
    warehouse: Named;
    source: DocLink | null;
    children: DocLink[];
    lines: DocLine[];
    payments: { number: string; date: string; method: PaymentMethod; amount: number }[];
};

export type NewDoc = {
    type: DocType;
    warehouse_id: number;
    party_id?: number;
    source_id?: number;
    date?: string;
    party_ref?: string;
    notes?: string;
    due_date?: string;
    payment_method?: string;
    place_of_supply?: string;
    shipping?: number;
    round_off?: number;
    lines: {
        item_id?: number;
        description?: string;
        discount?: number;
        qty: number;
        source_line_id?: number;
        unit?: string;
        price?: number;
        discount_pct?: number;
        tax_rate?: number;
        batch_id?: number;
        batch_no?: string;
        expiry_date?: string;
    }[];
};

export type PaymentLink = { token: string; path: string; amount: number; upi: string | null };

export type MatchRow = {
    item: string;
    billed_qty: number;
    billed_price: number;
    ordered_qty: number | null;
    ordered_price: number | null;
    received_qty: number | null;
    price_diff: number;
    ok: boolean;
};

export type ReorderRow = {
    item_id: number;
    sku: string;
    name: string;
    unit: string;
    on_hand: number;
    on_order: number;
    reorder_level: number;
    suggested: number;
    price: number | null;
};
