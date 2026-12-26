import { useApi } from "@/shared/hooks/useApi";
import type { AccountsOverview, GstReturns, Valuation } from "../types";

export const useAccountsOverview = (period: string) => useApi<AccountsOverview>(`accounts/overview?${period}`);
export const useGst = (period: string) => useApi<GstReturns>(`accounts/gst?${period}`);
export const useValuation = () => useApi<Valuation>("accounts/valuation");
