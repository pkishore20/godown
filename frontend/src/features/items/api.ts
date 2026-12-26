import { api } from "@/shared/lib/api";
import type { FormValues } from "@/shared/types";
import type { ItemDetail, PriceList } from "./types";

export const itemListPath = (category: string, low: boolean) => `items?category=${encodeURIComponent(category)}&low=${low ? 1 : 0}`;
export const itemLedgerPath = (id: string) => `items/${id}/ledger`;
export const batchListPath = (expiring: boolean) => `batches?expiring=${expiring ? 1 : 0}`;

export const saveItem = (body: FormValues, id?: number) => api<ItemDetail>(id ? `items/${id}` : "items", id ? "PUT" : "POST", body);

export const savePriceList = (body: { name: string; prices: { item_id: number; price: number }[] }, id?: number) =>
    api<PriceList>(id ? `price-lists/${id}` : "price-lists", id ? "PUT" : "POST", body);
