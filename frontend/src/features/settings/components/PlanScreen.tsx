"use client";
import { usePlan } from "@/features/settings/hooks/useSettings";
import { PageHead } from "@/shared/components/PageHead";
import { State } from "@/shared/components/State";
import { Table } from "@/shared/components/Table";
import type { Resource } from "@/features/settings/types";

export default function PlanScreen() {
    const { data: d, error } = usePlan();
    if (!d) return <State error={error} loading />;
    const limit = (v: number | null) => v ?? "Unlimited";
    return (
        <>
            <PageHead
                title="Plan & billing"
                note={`You are on ${d.plans[d.current].label}. To change plan, contact your software provider.`}
            />
            <Table
                rows={(["users", "branches", "items"] as Resource[]).map((k) => ({ id: k, k }))}
                columns={[
                    { head: "Resource", cell: (r) => r.k },
                    { head: "Used", num: true, cell: (r) => d.usage[r.k] },
                    { head: "Allowed", num: true, cell: (r) => limit(d.plans[d.current][r.k]) },
                ]}
            />
            <h2>Plans</h2>
            <Table
                rows={Object.entries(d.plans).map(([id, p]) => ({ id, ...p }))}
                columns={[
                    {
                        head: "Plan",
                        cell: (p) => (
                            <>
                                {p.label}
                                {p.id === d.current && " (yours)"}
                            </>
                        ),
                    },
                    { head: "Users", num: true, cell: (p) => limit(p.users) },
                    { head: "Branches", num: true, cell: (p) => limit(p.branches) },
                    { head: "Items", num: true, cell: (p) => limit(p.items) },
                ]}
            />
        </>
    );
}
