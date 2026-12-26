"use client";
import { useApi } from "@/lib/api";
import { money, qty } from "@/lib/format";
import { PageHead, Stat, State, Table, Tag } from "@/components/ui";

export default function Valuation() {
  const { data: d, error } = useApi<any>("accounts/valuation");
  if (!d) return <State error={error} loading />;
  return (
    <>
      <PageHead title="Valuation" note="Weighted average cost." />
      <div className="stats"><Stat title="Stock at cost" value={money(d.total_value)} /><Stat title="Stock at sale price" value={money(d.total_retail)} /></div>
      <Table rows={d.rows.map((r: any) => ({ ...r, id: r.item_id }))} href={(r: any) => `/items/${r.id}`} columns={[
        { head: "Code", cell: (r: any) => <Tag>{r.sku}</Tag> }, { head: "Item", cell: (r: any) => r.name }, { head: "On hand", num: true, cell: (r: any) => qty(r.on_hand) },
        { head: "Avg cost", num: true, cell: (r: any) => money(r.avg_cost) }, { head: "Value", num: true, cell: (r: any) => money(r.value) },
      ]} />
    </>
  );
}
