import useSWR, { type SWRConfiguration } from "swr";
import { api, type ApiError } from "../lib/api";
import type { Page } from "../types";

export function useApi<T = any>(path: string | null, config?: SWRConfiguration) {
    return useSWR<T, ApiError>(path, (p: string) => api<T>(p), { shouldRetryOnError: false, ...config });
}

/** Every row of a paged list, for pickers and scanners where a cut-off list hides stock. */
export function useAll<T = any>(path: string | null) {
    return useSWR<{ data: T[] }, ApiError>(
        path && `all:${path}`,
        async () => {
            const at = (page: number) => api<Page<T>>(`${path}${path!.includes("?") ? "&" : "?"}per_page=500&page=${page}`);
            const first = await at(1);
            const rest = await Promise.all(Array.from({ length: first.last_page - 1 }, (_, n) => at(n + 2)));
            return { data: [first, ...rest].flatMap((p) => p.data) };
        },
        { shouldRetryOnError: false },
    );
}
