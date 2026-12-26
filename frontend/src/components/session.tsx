"use client";
import { createContext, useContext } from "react";

export type Session = {
  user: { id: number; name: string; email: string; role: string; branch_id: number | null };
  permissions: string[];
  company: { id: number; name: string; gstin?: string; state_code: string; address?: string; phone?: string; email?: string; plan: string; settings: Record<string, any> };
};

export const SessionContext = createContext<Session | null>(null);

export function useSession() {
  const s = useContext(SessionContext);
  if (!s) throw new Error("No session");
  return { ...s, can: (p: string) => s.permissions.includes(p) };
}
