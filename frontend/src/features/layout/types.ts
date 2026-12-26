import type { DocType, PartyType } from "@/shared/types";

export type SearchResult = {
    items: { id: number; name: string; sku: string }[];
    parties: { id: number; name: string; type: PartyType }[];
    documents: { id: number; number: string; type: DocType; total?: number; status: string }[];
};
