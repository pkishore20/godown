"use client";
import Link from "next/link";
import { useState } from "react";
import { useApi, useAll } from "@/lib/api";
import { money, qty } from "@/lib/format";
import { PageHead, Table } from "@/components/ui";

export default function Matching() {
  const { data: bills } = useAll("documents?type=bill");
  const [id, setId] = useState("");
  const { data: rows } = useApi<any[]>(id ? `documents/${id}/match` : null);
  return (
    <>
      <PageHead title="Bill matching" note="Compare what was billed with what you ordered and received." />
      <select className="search" aria-label="Bill" value={id} onChange={(e) => setId(e.target.value)}>
        <option value="">Choose a bill…</option>
        {bills?.data.map((b: any) => <option key={b.id} value={b.id}>{b.number} · {b.party?.name} · {money(b.total)}</option>)}
      </select>
      {id && (
        <>
          <Table rows={rows} columns={[
            { head: "Item", cell: (r: any) => r.item },
            { head: "Ordered", num: true, cell: (r: any) => r.ordered_qty == null ? "-" : `${qty(r.ordered_qty)} @ ${money(r.ordered_price)}` },
            { head: "Received", num: true, cell: (r: any) => r.received_qty == null ? "-" : qty(r.received_qty) },
            { head: "Billed", num: true, cell: (r: any) => `${qty(r.billed_qty)} @ ${money(r.billed_price)}` },
            { head: "Result", cell: (r: any) => r.ok ? <span className="good">Matches</span> : <span className="bad">{r.ordered_qty == null ? "No order to compare" : r.price_diff ? `Price differs by ${money(r.price_diff)}` : "Quantity differs"}</span> },
          ]} />
          <Link className="button" href={`/purchases/bill/${id}`}>Open bill</Link>
        </>
      )}
    </>
  );
}
