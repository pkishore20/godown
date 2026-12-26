import { createContext, useContext } from "react";
import type { Session } from "@/shared/types";

export const SessionContext = createContext<Session | null>(null);

export function useSession() {
    const s = useContext(SessionContext);
    if (!s) throw new Error("No session");
    return { ...s, can: (p: string) => s.permissions.includes(p) };
}
