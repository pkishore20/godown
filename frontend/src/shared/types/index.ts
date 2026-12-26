export type Page<T> = { data: T[]; total: number; current_page: number; last_page: number };

export type DocType =
    | "quotation"
    | "sales_order"
    | "delivery_challan"
    | "invoice"
    | "credit_note"
    | "purchase_order"
    | "goods_receipt"
    | "bill"
    | "debit_note";

export type PartyType = "customer" | "supplier";

/** Money in from customers, or out to suppliers. */
export type Direction = "in" | "out";

export type PaymentMethod = "cash" | "upi" | "bank" | "card" | "cheque";

/** The parts of a record that other records carry with them. */
export type Named = { id: number; name: string };

export type Company = {
    id: number;
    name: string;
    gstin?: string;
    state_code: string;
    address?: string;
    phone?: string;
    email?: string;
    plan: string;
    settings: CompanySettings;
};

export type CompanySettings = {
    allow_negative_stock: boolean;
    po_approval_above: number;
    discount_approval_above: number;
    expiry_alert_days: number;
    low_stock_alerts: boolean;
    overdue_alerts: boolean;
    round_totals: boolean;
    upi_id?: string;
    invoice_terms?: string;
};

export type Session = {
    user: { id: number; name: string; email: string; role: string; branch_id: number | null };
    permissions: string[];
    company: Company;
};

/** What a form hands back: field name to typed text, number or tick. */
export type FormValues = Record<string, any>;
