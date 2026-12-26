"use client";
import Link from "next/link";
import { useState } from "react";
import { useApi } from "@/lib/api";
import { money, qty } from "@/lib/format";
import { useSession } from "@/components/session";
import { PageHead, Table, Tag } from "@/components/ui";

export default function Reorder() {
  const { data } = useApi<any[]>("reorder");
  const { can } = useSession();
  const [skip, setSkip] = useState<number[]>([]);
  const [amount, setAmount] = useState<Record<number, string>>({});
  const chosen = (data ?? []).filter((r) => !skip.includes(r.item_id));
  const query = chosen.map((r) => `${r.item_id}:${amount[r.item_id] || r.suggested}`).join(",");
  return (
    <>
      <PageHead title="Reorder list" note="Items at or below their reorder level, after counting what is already on order.">
        {chosen.length > 0 && can("purchases.edit") && <Link className="button primary" href={`/purchases/purchase_order/new?items=${query}`}>Make purchase order ({chosen.length})</Link>}
      </PageHead>
      <Table rows={data?.map((r) => ({ ...r, id: r.item_id }))} empty="Stock is above reorder levels. Nothing to buy today." columns={[
        { head: "Include", cell: (r: any) => <input type="checkbox" aria-label={`Include ${r.name}`} checked={!skip.includes(r.id)} onChange={(e) => setSkip(e.target.checked ? skip.filter((x) => x !== r.id) : [...skip, r.id])} /> },
        { head: "Item", cell: (r: any) => <><Link href={`/items/${r.id}`}>{r.name}</Link> <Tag>{r.sku}</Tag></> },
        { head: "On hand", num: true, cell: (r: any) => qty(r.on_hand) },
        { head: "On order", num: true, cell: (r: any) => qty(r.on_order) },
        { head: "Reorder at", num: true, cell: (r: any) => qty(r.reorder_level) },
        { head: "Buy", num: true, cell: (r: any) => <input type="number" style={{ width: 96 }} aria-label={`Quantity of ${r.name}`} value={amount[r.id] ?? r.suggested} onChange={(e) => setAmount({ ...amount, [r.id]: e.target.value })} /> },
        ...(can("costs.view") ? [{ head: "Cost", num: true, cell: (r: any) => money((Number(amount[r.id]) || r.suggested) * r.price) }] : []),
      ]} />
    </>
  );
}
