"use client";
import Link from "next/link";
import { useAll } from "@/lib/api";
import { day } from "@/lib/format";

export default function Receive() {
  const { data: a } = useAll("documents?type=purchase_order&status=confirmed");
  const { data: b } = useAll("documents?type=purchase_order&status=partial");
  const orders = a && b ? [...a.data, ...b.data] : null;
  return (
    <>
      <h1>Receive goods</h1>
      <p className="muted">Pick the order that arrived.</p>
      {orders?.length === 0 && <div className="card">No purchase orders are waiting.</div>}
      <div className="tiles">{orders?.map((o) => <Link key={o.id} href={`/purchases/goods_receipt/new?source=${o.id}`}>{o.party?.name}<small>{o.number} · {day(o.date)}</small></Link>)}</div>
    </>
  );
}
