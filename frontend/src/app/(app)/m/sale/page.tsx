"use client";
import Link from "next/link";
import { useState } from "react";
import { api, useApi, useAll } from "@/lib/api";
import { findByCode } from "@/lib/find";
import { money } from "@/lib/format";
import { homeWarehouse } from "@/lib/warehouse";
import { useSession } from "@/components/session";
import Scanner from "@/components/Scanner";
import { toast, useAction } from "@/components/ui";

export default function QuickSale() {
  const { company, user } = useSession();
  const { data: items } = useAll("items");
  const { data: warehouses } = useApi<any[]>("warehouses");
  const { data: customers } = useAll("parties?type=customer");
  const [party, setParty] = useState("");
  const { data: lists } = useApi<any[]>("price-lists");
  const [method, setMethod] = useState("cash");
  const [lines, setLines] = useState<{ item: any; qty: number }[]>([]);
  const [done, setDone] = useState<any>(null);
  const { busy, run } = useAction();

  const listId = customers?.data.find((c: any) => String(c.id) === party)?.price_list_id;
  const priceOf = (item: any) => lists?.find((l) => l.id === listId)?.prices.find((p: any) => p.item_id === item.id)?.price ?? item.sale_price;
  const add = (code: string) => {
    const item = findByCode(items?.data ?? [], code);
    if (!item) return toast(`No item matches “${code}”`, true);
    if (item.track_batch) return toast("Batch items are billed from the full invoice screen.", true);
    setDone(null);
    setLines((l) => (l.some((x) => x.item.id === item.id) ? l.map((x) => (x.item.id === item.id ? { ...x, qty: x.qty + 1 } : x)) : [...l, { item, qty: 1 }]));
  };
  const estimate = lines.reduce((s, l) => s + l.qty * priceOf(l.item) * (1 + l.item.tax_rate / 100), 0);

  const sell = () => run(async () => {
    const doc = await api("documents", "POST", {
      type: "invoice", warehouse_id: homeWarehouse(warehouses!, user.branch_id), party_id: party ? Number(party) : undefined,
      payment_method: method === "credit" && party ? undefined : method === "credit" ? "cash" : method,
      lines: lines.map((l) => ({ item_id: l.item.id, qty: l.qty })),
    });
    setDone(doc);
    setLines([]);
    return doc;
  }, "Bill saved");

  return (
    <>
      <h1>Quick sale</h1>
      {done && (
        <div className="card">
          <strong>{done.number}</strong> · {money(done.total)}
          <div className="actions"><a className="button primary" href={`/print/${done.id}?size=roll`} target="_blank">Print bill</a><Link className="button" href={`/sales/invoice/${done.id}`}>Open</Link></div>
        </div>
      )}
      <Scanner onCode={add} />
      {lines.map((l, i) => (
        <div key={l.item.id} className="card actions">
          <span style={{ flex: 1 }}><strong>{l.item.name}</strong><br /><small>{money(priceOf(l.item))} + GST</small></span>
          <button aria-label="Less" onClick={() => setLines(lines.flatMap((x, n) => (n !== i ? [x] : x.qty > 1 ? [{ ...x, qty: x.qty - 1 }] : [])))}>−</button>
          <input type="number" min={0.001} step="any" aria-label="Quantity" style={{ width: 76 }} value={l.qty} onChange={(e) => setLines(lines.map((x, n) => (n === i ? { ...x, qty: Number(e.target.value) } : x)))} />
          <button aria-label="More" onClick={() => setLines(lines.map((x, n) => (n === i ? { ...x, qty: x.qty + 1 } : x)))}>+</button>
        </div>
      ))}
      {lines.length > 0 && (
        <div className="card form">
          <label className="field"><span>Customer</span><select value={party} onChange={(e) => { setParty(e.target.value); if (!e.target.value && method === "credit") setMethod("cash"); }}><option value="">Walk-in</option>{customers?.data.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          <label className="field"><span>Paid by</span><select value={method} onChange={(e) => setMethod(e.target.value)}><option value="cash">Cash</option><option value="upi">UPI</option><option value="card">Card</option>{party && <option value="credit">On credit</option>}</select></label>
          <button className="primary wide" disabled={busy || !warehouses || lines.some((l) => !(l.qty > 0))} onClick={sell}>Bill {money(company.settings.round_totals ? Math.round(estimate) : estimate)}</button>
        </div>
      )}
    </>
  );
}
