"use client";
import { useState } from "react";
import { api, useApi, useAll } from "@/lib/api";
import { findByCode } from "@/lib/find";
import { useSession } from "@/components/session";
import { homeWarehouse } from "@/lib/warehouse";
import Scanner from "@/components/Scanner";
import { toast, useAction } from "@/components/ui";

export default function PhoneCount() {
  const { data: items } = useAll("items");
  const { data: warehouses } = useApi<any[]>("warehouses");
  const [warehouse, setWarehouse] = useState("");
  const [lines, setLines] = useState<{ item: any; qty: number }[]>([]);
  const { busy, run } = useAction();
  const { user } = useSession();
  const add = (code: string) => {
    const item = findByCode(items?.data ?? [], code);
    if (!item || item.is_kit) return toast(`No countable item matches “${code}”`, true);
    if (item.track_batch) return toast("Count batch items from Stock, Counts.", true);
    setLines((l) => (l.some((x) => x.item.id === item.id) ? l.map((x) => (x.item.id === item.id ? { ...x, qty: x.qty + 1 } : x)) : [...l, { item, qty: 1 }]));
  };
  const save = async () => {
    const ok = await run(() => api("stock-orders", "POST", { type: "count", warehouse_id: Number(warehouse || homeWarehouse(warehouses!, user.branch_id)), lines: lines.map((l) => ({ item_id: l.item.id, qty: l.qty })) }), "Count saved. Post it from Stock, Counts.");
    if (ok) setLines([]);
  };
  return (
    <>
      <h1>Cycle count</h1>
      <p className="muted">Scan each piece or type the quantity.</p>
      <select aria-label="Warehouse" value={warehouse || String(homeWarehouse(warehouses ?? [], user.branch_id) ?? "")} onChange={(e) => setWarehouse(e.target.value)}>{warehouses?.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select>
      <Scanner onCode={add} />
      {lines.map((l, i) => (
        <div key={l.item.id} className="card actions">
          <strong style={{ flex: 1 }}>{l.item.name}</strong>
          <input type="number" min={0} step="any" inputMode="decimal" aria-label={`Count of ${l.item.name}`} style={{ width: 90 }} value={l.qty} onChange={(e) => setLines(lines.map((x, n) => (n === i ? { ...x, qty: Number(e.target.value) } : x)))} />
          <button aria-label="Remove" onClick={() => setLines(lines.filter((_, n) => n !== i))}>✕</button>
        </div>
      ))}
      <button className="primary" disabled={!lines.length || busy || !warehouses?.length} onClick={save}>Save count</button>
    </>
  );
}
