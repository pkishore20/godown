import { useApi } from "@/shared/hooks/useApi";
import type { SearchResult } from "../types";

/** Searches from the second letter on. */
export const useSearch = (term: string) =>
    useApi<SearchResult>(term.trim().length >= 2 ? `search?q=${encodeURIComponent(term.trim())}` : null, { keepPreviousData: true });
