import type { Doc } from "@/features/documents/types";
import type { Payment } from "@/features/payments/types";
import type { PartyType } from "@/shared/types";

export type Party = {
    id: number;
    type: PartyType;
    name: string;
    phone: string | null;
    email: string | null;
    gstin: string | null;
    state_code: string | null;
    address: string | null;
    credit_limit: number;
    payment_terms_days: number;
    price_list_id: number | null;
    opening_balance: number;
    due: number;
};

export type PartyDetail = Party & { documents: Doc[]; payments: Payment[] };
