import { api } from "@/shared/lib/api";

export const EXPENSES = "accounts/expenses";
export const tallyFileUrl = (period: string) => `/api/v1/accounts/tally?${period}`;

export const deleteExpense = (id: number) => api<void>(`${EXPENSES}/${id}`, "DELETE");
