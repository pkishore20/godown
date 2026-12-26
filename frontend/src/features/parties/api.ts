import type { PartyType } from "@/shared/types";

export const PARTIES = "parties";
export const partyListPath = (type: PartyType) => `${PARTIES}?type=${type}`;
