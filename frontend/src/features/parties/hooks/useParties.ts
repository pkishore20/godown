import { useAll, useApi } from "@/shared/hooks/useApi";
import type { PartyType } from "@/shared/types";
import { partyListPath } from "../api";
import type { Party, PartyDetail } from "../types";

export const useParties = (type: PartyType, wanted = true) => useAll<Party>(wanted ? partyListPath(type) : null);
export const useParty = (id: string) => useApi<PartyDetail>(`parties/${id}`);
