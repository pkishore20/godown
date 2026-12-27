import { STATES } from "@/shared/constants/states";

/** One line from the parts that are filled in. */
export function fullAddress(address: string | null, city: string | null, stateCode: string | null, pin: string | null) {
    const state = STATES.find(([code]) => code === stateCode)?.[1];
    return [address, city, state, pin].filter(Boolean).join(", ");
}
