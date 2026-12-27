import { api } from "@/shared/lib/api";
import type { Direction } from "@/shared/types";
import type { NewPayment, Payment, Receipt } from "./types";

export const COLLECTIONS = "collections";
export const paymentListPath = (direction: Direction, filters = "") => `payments?direction=${direction}${filters}`;
export const paymentSummaryPath = (direction: Direction, filters = "") => `payments/summary?direction=${direction}${filters}`;

export const createPayment = (body: NewPayment) => api<Payment>("payments", "POST", body);
export const cancelPayment = (id: number) => api<Payment>(`payments/${id}/cancel`, "POST");
export const matchReceipt = (id: number, documentId: number) =>
    api<Receipt>(`${COLLECTIONS}/${id}/match`, "POST", { document_id: documentId });
