import { useApi } from "@/shared/hooks/useApi";
import type { Named } from "@/shared/types";
import { MISSIONS } from "../api";
import type { DaySheet, Decision, Leaks, Mission, TrustScore } from "../types";

export const useDecisions = () => useApi<Decision[]>("decisions");
export const useTrustScore = () => useApi<TrustScore>("trust-score");
export const useMissions = (wanted: boolean) => useApi<Mission[]>(wanted ? MISSIONS : null);
export const useAssignees = (wanted: boolean) => useApi<Named[]>(wanted ? `${MISSIONS}/assignees` : null);
export const useDaySheet = (branchId: string, date: string, wanted: boolean) =>
    useApi<DaySheet>(branchId && wanted ? `day-close?branch_id=${branchId}&date=${date}` : null);
export const useLeaks = () => useApi<Leaks>("leaks");
