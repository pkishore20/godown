"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { useApi } from "@/lib/api";
import { day, label, money, qty } from "@/lib/format";
import { useSession } from "@/components/session";
import { BinGauge, List, PageHead, State, Stat, Table, Tag } from "@/components/ui";

export default function ItemPage() {
  const { id } = useParams<{ id: string }>();
  const { can } = useSession();
  const { data: i, error } = useApi<any>(`items/${id}`);
  const [tab, setTab] = useState<"stock" | "ledger">("stock");
  if (!i) return <State error={error} loading />;
  return (
    <>
      <PageHead title={i.name} note={<><Tag>{i.sku}</Tag> {i.category} {i.hsn && `· HSN ${i.hsn}`} · GST {i.tax_rate}%</>}>
        {can("items.edit") && <Link className="button" href={`/items/${id}/edit`}>Edit item</Link>}
        <Link className="button" href={`/items/labels?item=${id}`}>Print labels</Link>
      </PageHead>
      <div className="stats">
        <Stat title="On hand" value={<>{qty(i.on_hand)} {i.unit}<BinGauge onHand={i.on_hand} level={i.reorder_level} /></>} />
        <Stat title="Sale price" value={money(i.sale_price)} />
        {can("costs.view") && <Stat title="Average cost" value={money(i.avg_cost)} />}
        <Stat title="Reorder level" value={qty(i.reorder_level)} />
      </div>
      <div className="tabs" role="tablist">
        {(["stock", "ledger"] as const).map((t) => <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? "primary" : undefined} onClick={() => setTab(t)}>{t === "stock" ? "Where it is" : "Stock ledger"}</button>)}
      </div>
      {tab === "stock" ? (
        <>
          {i.is_kit && <><h2>Kit contents</h2><Table rows={i.components} columns={[{ head: "Item", cell: (c: any) => <Link href={`/items/${c.item_id}`}>{c.item.name}</Link> }, { head: "Qty", num: true, cell: (c: any) => qty(c.qty) }]} /></>}
          <Table rows={i.balances.filter((b: any) => b.qty !== 0)} empty="No stock held." columns={[
            { head: "Warehouse", cell: (b: any) => b.warehouse.name },
            { head: "Batch", cell: (b: any) => b.batch ? `${b.batch.batch_no} (exp ${day(b.batch.expiry_date)})` : "-" },
            { head: "Qty", num: true, cell: (b: any) => `${qty(b.qty)} ${i.unit}` },
          ]} />
        </>
      ) : (
        <List<any> path={`items/${id}/ledger`} empty="No movements yet." columns={[
          { head: "When", cell: (m) => day(m.created_at) },
          { head: "Why", cell: (m) => label(m.reason) },
          { head: "Warehouse", cell: (m) => m.warehouse.name },
          { head: "By", cell: (m) => m.user?.name ?? "System" },
          { head: "Change", num: true, cell: (m) => <span className={m.qty < 0 ? "bad" : "good"}>{m.qty > 0 ? "+" : ""}{qty(m.qty)}</span> },
          { head: "Balance", num: true, cell: (m) => qty(m.running) },
        ]} />
      )}
    </>
  );
}
