import type { SWRConfiguration } from "swr";
import { useAll, useApi } from "@/shared/hooks/useApi";
import type { Batch, Item, ItemDetail, PriceList } from "../types";

export const useItems = () => useAll<Item>("items");
export const useItem = (id?: number | string | null, config?: SWRConfiguration) => useApi<ItemDetail>(id ? `items/${id}` : null, config);
export const useCategories = () => useApi<string[]>("items/categories");
export const useBatches = () => useAll<Batch>("batches");
export const usePriceLists = (wanted = true) => useApi<PriceList[]>(wanted ? "price-lists" : null);
