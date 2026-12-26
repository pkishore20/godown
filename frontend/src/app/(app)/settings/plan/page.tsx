"use client";
import { useApi } from "@/lib/api";
import { PageHead, State, Table } from "@/components/ui";

export default function Plan() {
  const { data: d, error } = useApi<any>("settings/plan");
  if (!d) return <State error={error} loading />;
  const limit = (v: number | null) => v ?? "Unlimited";
  return (
    <>
      <PageHead title="Plan & billing" note={`You are on ${d.plans[d.current].label}. To change plan, contact your software provider.`} />
      <Table rows={["users", "branches", "items"].map((k) => ({ id: k, k }))} columns={[
        { head: "Resource", cell: (r: any) => r.k }, { head: "Used", num: true, cell: (r: any) => d.usage[r.k] }, { head: "Allowed", num: true, cell: (r: any) => limit(d.plans[d.current][r.k]) },
      ]} />
      <h2>Plans</h2>
      <Table rows={Object.entries(d.plans).map(([id, p]: any) => ({ id, ...p }))} columns={[
        { head: "Plan", cell: (p: any) => <>{p.label}{p.id === d.current && " (yours)"}</> }, { head: "Users", num: true, cell: (p: any) => limit(p.users) },
        { head: "Branches", num: true, cell: (p: any) => limit(p.branches) }, { head: "Items", num: true, cell: (p: any) => limit(p.items) },
      ]} />
    </>
  );
}
