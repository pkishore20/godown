import { api } from "@/shared/lib/api";
import type { DocType } from "@/shared/types";
import type { Doc, NewDoc, PaymentLink } from "./types";

type Id = number | string;

export const docListPath = (type: DocType, filters = "") => `documents?type=${type}${filters}`;
export const docSummaryPath = (type: DocType, filters = "") => `documents/summary?type=${type}${filters}`;

export const createDoc = (body: NewDoc) => api<Doc>("documents", "POST", body);
export const approveDoc = (id: Id) => api<Doc>(`documents/${id}/approve`, "POST");
export const rejectDoc = (id: Id) => api<Doc>(`documents/${id}/reject`, "POST");
export const cancelDoc = (id: Id, reason: string) => api<Doc>(`documents/${id}/cancel`, "POST", { reason });
export const answerQuotation = (id: Id, status: "accepted" | "declined") => api<Doc>(`documents/${id}/progress`, "PUT", { status });
export const savePicked = (id: Id, picked: Record<string, number>) => api<Doc>(`documents/${id}/progress`, "PUT", { picked });
export const createPaymentLink = (id: Id) => api<PaymentLink>(`documents/${id}/payment-link`, "POST");
