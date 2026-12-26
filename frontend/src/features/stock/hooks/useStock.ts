import { useApi } from "@/shared/hooks/useApi";
import { BRANCHES, WAREHOUSES } from "../api";
import type { Branch, StockOrderDetail, Warehouse } from "../types";

export const useWarehouses = () => useApi<Warehouse[]>(WAREHOUSES);
export const useBranches = () => useApi<Branch[]>(BRANCHES);
export const useStockOrder = (id: number) => useApi<StockOrderDetail>(`stock-orders/${id}`);
