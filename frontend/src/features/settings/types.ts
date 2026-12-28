import type { Named } from "@/shared/types";

export type StaffUser = { id: number; name: string; email: string; role: string; branch: Named | null; is_active: boolean };
export type ActivityRow = { id: number; created_at: string; user: Named | null; action: string; summary: string; changes: { field: string; old: string | null; new: string | null }[] };

export type Resource = "users" | "branches" | "items";
/** A null limit means unlimited. */
export type PlanLimits = { label: string } & Record<Resource, number | null>;
export type PlanInfo = { current: string; plans: Record<string, PlanLimits>; usage: Record<Resource, number> };
