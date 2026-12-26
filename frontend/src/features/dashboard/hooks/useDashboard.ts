import { useApi } from "@/shared/hooks/useApi";
import type { ActionCentre, BranchSummary, Dashboard, SetupStep } from "../types";

export const useDashboard = () => useApi<Dashboard>("dashboard");
export const useBranchSummaries = () => useApi<BranchSummary[]>("dashboard/branches");
export const useSetupSteps = () => useApi<SetupStep[]>("dashboard/setup");
export const useActionCentre = () => useApi<ActionCentre>("action-centre");
