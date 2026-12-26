import { useApi } from "@/shared/hooks/useApi";
import { reportPath } from "../api";
import type { Report, ReportLink } from "../types";

export const useReports = () => useApi<ReportLink[]>("reports");
export const useReport = (key: string, period: string) => useApi<Report>(reportPath(key, period));
