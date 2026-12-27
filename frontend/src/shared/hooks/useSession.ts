import { createContext, useContext } from "react";
import type { Session } from "@/shared/types";

export const SessionContext = createContext<Session | null>(null);

/** "reports.*" is met by any right on that module. */
export const allows = (held: string[], wanted: string) => (wanted.endsWith(".*") ? held.some((p) => p.startsWith(wanted.slice(0, -1))) : held.includes(wanted));

export function useSession() {
    const s = useContext(SessionContext);
    if (!s) throw new Error("No session");
    return { ...s, can: (p: string) => allows(s.permissions, p) };
}
