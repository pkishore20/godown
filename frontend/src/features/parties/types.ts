import type { Doc } from "@/features/documents/types";
import type { Payment } from "@/features/payments/types";
import type { PartyType } from "@/shared/types";

export type Party = {
    id: number;
    type: PartyType;
    code: string;
    name: string;
    phone: string | null;
    email: string | null;
    gstin: string | null;
    state_code: string | null;
    address: string | null;
    city: string | null;
    pin_code: string | null;
    shipping_address: string | null;
    shipping_city: string | null;
    shipping_state_code: string | null;
    shipping_pin_code: string | null;
    pan_number: string | null;
    bank_name: string | null;
    bank_branch: string | null;
    account_number: string | null;
    ifsc_code: string | null;
    credit_limit: number;
    payment_terms_days: number;
    price_list_id: number | null;
    opening_balance: number;
    is_active: boolean;
    due: number;
};

export type PartyDetail = Party & { documents: Doc[]; payments: Payment[] };
