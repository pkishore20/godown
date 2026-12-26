import { useApi } from "@/shared/hooks/useApi";
import type { Session } from "@/shared/types";

export function usePrintData<T>(path: string) {
    const { data: session, error: e1 } = useApi<Session>("auth/me");
    const { data, error: e2 } = useApi<T>(path);
    return { company: session?.company, data, error: e1 || e2 };
}
