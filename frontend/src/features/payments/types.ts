import type { Party } from "@/features/parties/types";
import type { Direction, PaymentMethod } from "@/shared/types";

export type Payment = {
    id: number;
    number: string;
    direction: Direction;
    date: string;
    method: PaymentMethod;
    status: string;
    amount: number;
    reference: string | null;
    party: Party | null;
};
export type PaymentDetail = Payment & { allocations: { id: number; amount: number; document: { id: number; number: string } }[] };

export type NewPayment = {
    direction: Direction;
    party_id?: number;
    amount: number;
    method: PaymentMethod;
    date?: string;
    reference?: string;
    allocations?: { document_id: number; amount: number }[];
};

export type Receipt = { id: number; reference: string; date: string; narration: string | null; amount: number; status: string };
export type GatewaySetup = { webhook_path: string; secret: string };
export type PublicPayLink = { company: string; number: string; amount: number; paid: boolean; upi: string | null };
