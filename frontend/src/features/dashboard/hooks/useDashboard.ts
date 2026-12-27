import { useApi } from "@/shared/hooks/useApi";
import type { ActionCentre, BranchSummary, Dashboard, SetupStep, Inventory } from "../types";

export const useInventory = (days: number, allowed: boolean) => useApi<Inventory>(allowed ? `dashboard/inventory?days=${days}` : null, { keepPreviousData: true });
export const useDashboard = () => useApi<Dashboard>("dashboard");
export const useBranchSummaries = () => useApi<BranchSummary[]>("dashboard/branches");
export const useSetupSteps = () => useApi<SetupStep[]>("dashboard/setup");
export const useActionCentre = () => useApi<ActionCentre>("action-centre");
