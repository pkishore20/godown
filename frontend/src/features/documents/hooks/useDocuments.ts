import type { SWRConfiguration } from "swr";
import { useAll, useApi } from "@/shared/hooks/useApi";
import type { DocType } from "@/shared/types";
import { docListPath } from "../api";
import type { Doc, DocDetail, MatchRow, ReorderRow } from "../types";

export const useDoc = (id?: number | string | null, config?: SWRConfiguration) => useApi<DocDetail>(id ? `documents/${id}` : null, config);
export const useDocs = (type: DocType, wanted = true) => useAll<Doc>(wanted ? docListPath(type) : null);

/** Orders with something still to send or receive. */
export function useOpenOrders(type: "sales_order" | "purchase_order") {
    const { data: confirmed, error } = useAll<Doc>(docListPath(type, "&status=confirmed"));
    const { data: partial } = useAll<Doc>(docListPath(type, "&status=partial"));
    return { orders: confirmed && partial ? [...confirmed.data, ...partial.data] : undefined, error };
}

export const useBillMatch = (billId: string) => useApi<MatchRow[]>(billId ? `documents/${billId}/match` : null);
export const useReorder = () => useApi<ReorderRow[]>("reorder");
