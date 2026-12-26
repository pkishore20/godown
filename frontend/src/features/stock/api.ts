import { api } from "@/shared/lib/api";
import type { NewStockOrder, StockOrder, StockOrderType } from "./types";

export const WAREHOUSES = "warehouses";
export const BRANCHES = "branches";
export const stockListPath = (warehouseId: string) => `stock?warehouse_id=${warehouseId}`;
export const stockOrderListPath = (type: StockOrderType) => `stock-orders?type=${type}`;

export const createStockOrder = (body: NewStockOrder) => api<StockOrder>("stock-orders", "POST", body);
export const postCount = (id: number) => api<StockOrder>(`stock-orders/${id}/post`, "POST");
