import { useApi } from "@/shared/hooks/useApi";
import type { PlanInfo } from "../types";

export const usePlan = () => useApi<PlanInfo>("settings/plan");
