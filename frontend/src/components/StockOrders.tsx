"use client";
import { useState, type FormEvent } from "react";
import { api, useApi, useAll } from "@/lib/api";
import { day, label } from "@/lib/format";
import { homeWarehouse } from "@/lib/warehouse";
import { useSession } from "./session";
import { Badge, List, Modal, PageHead, Tag, useAction } from "./ui";

type Kind = "transfer" | "adjustment" | "count" | "opening";

export function StockOrderForm({ types, onClose }: { types: Kind[]; onClose: () => void }) {
  const { data: items } = useAll("items");
  const { data: warehouses } = useApi<any[]>("warehouses");
  const { data: batches } = useAll("batches");
  const [type, setType] = useState<Kind>(types[0]);
  const [head, setHead] = useState({ warehouse_id: "", to_warehouse_id: "", reason: "" });
  const [lines, setLines] = useState([{ item_id: "", qty: "", batch_id: "", batch_no: "", expiry_date: "", unit_cost: "" }]);
  const { busy, run } = useAction();
  const { user } = useSession();
  const from = head.warehouse_id || String(homeWarehouse(warehouses ?? [], user.branch_id) ?? "");
  const set = (i: number, patch: object) => setLines(lines.map((l, n) => (n === i ? { ...l, ...patch } : l)));
  const save = async (e: FormEvent) => {
    e.preventDefault();
    const ok = await run(() => api("stock-orders", "POST", {
      type, warehouse_id: Number(from), to_warehouse_id: type === "transfer" ? Number(head.to_warehouse_id) : undefined, reason: head.reason || undefined,
      lines: lines.map((l) => ({ item_id: Number(l.item_id), qty: Number(l.qty), batch_id: l.batch_id ? Number(l.batch_id) : undefined, batch_no: l.batch_no || undefined, expiry_date: l.expiry_date || undefined, unit_cost: l.unit_cost === "" ? undefined : Number(l.unit_cost) })),
    }), type === "count" ? "Count saved. Post it to correct stock." : "Stock updated");
    if (ok) onClose();
  };
  return (
    <Modal title={`New ${type === "opening" ? "opening stock entry" : type}`} onClose={onClose}>
      <form onSubmit={save} className="form">
        {types.length > 1 && <label className="field"><span>Type</span><select value={type} onChange={(e) => setType(e.target.value as Kind)}>{types.map((t) => <option key={t} value={t}>{label(t)}</option>)}</select></label>}
        <label className="field"><span>{type === "transfer" ? "From" : "Warehouse"} *</span><select value={from} onChange={(e) => setHead({ ...head, warehouse_id: e.target.value })}>{warehouses?.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select></label>
        {type === "transfer" && <label className="field"><span>To *</span><select required value={head.to_warehouse_id} onChange={(e) => setHead({ ...head, to_warehouse_id: e.target.value })}><option value="">Choose…</option>{warehouses?.filter((w) => String(w.id) !== from).map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select></label>}
        <label className="field wide"><span>Reason{type === "adjustment" && " *"}</span><input required={type === "adjustment"} value={head.reason} onChange={(e) => setHead({ ...head, reason: e.target.value })} placeholder={type === "adjustment" ? "Damaged, found, sample…" : ""} /></label>
        {type === "adjustment" && <p className="wide muted">Use a minus quantity to remove stock.</p>}
        {type === "count" && <p className="wide muted">Enter what you counted on the shelf.</p>}
        {lines.map((l, i) => {
          const item = items?.data.find((x: any) => String(x.id) === l.item_id);
          return (
            <div key={i} className="wide actions">
              <select required aria-label="Item" style={{ flex: "2 1 200px", width: "auto" }} value={l.item_id} onChange={(e) => set(i, { item_id: e.target.value, batch_id: "" })}>
                <option value="">Choose item…</option>{items?.data.filter((x: any) => !x.is_kit).map((x: any) => <option key={x.id} value={x.id}>{x.name} ({x.sku})</option>)}
              </select>
              <input required aria-label="Quantity" type="number" step="any" placeholder="Qty" style={{ width: 90 }} value={l.qty} onChange={(e) => set(i, { qty: e.target.value })} />
              {item?.track_batch && (type === "opening" ? (
                <>
                  <input required aria-label="Batch number" placeholder="Batch no" style={{ width: 110 }} value={l.batch_no} onChange={(e) => set(i, { batch_no: e.target.value })} />
                  <input aria-label="Expiry date" type="date" style={{ width: 150 }} value={l.expiry_date} onChange={(e) => set(i, { expiry_date: e.target.value })} />
                </>
              ) : (
                <select required aria-label="Batch" style={{ width: 140 }} value={l.batch_id} onChange={(e) => set(i, { batch_id: e.target.value })}>
                  <option value="">Batch…</option>{batches?.data.filter((b: any) => String(b.item_id) === l.item_id).map((b: any) => <option key={b.id} value={b.id}>{b.batch_no}</option>)}
                </select>
              ))}
              {type === "opening" && <input aria-label="Cost each" type="number" step="any" placeholder="Cost each" style={{ width: 110 }} value={l.unit_cost} onChange={(e) => set(i, { unit_cost: e.target.value })} />}
              {lines.length > 1 && <button type="button" aria-label="Remove line" onClick={() => setLines(lines.filter((_, n) => n !== i))}>✕</button>}
            </div>
          );
        })}
        <div className="wide actions">
          <button type="button" onClick={() => setLines([...lines, { item_id: "", qty: "", batch_id: "", batch_no: "", expiry_date: "", unit_cost: "" }])}>Add line</button>
          <button className="primary" disabled={busy || !from}>Save</button>
        </div>
      </form>
    </Modal>
  );
}

function OrderDetail({ id, onClose }: { id: number; onClose: () => void }) {
  const { data: o } = useApi<any>(`stock-orders/${id}`);
  const { can } = useSession();
  const { busy, run } = useAction();
  if (!o) return null;
  return (
    <Modal title={`${o.number} · ${label(o.type)}`} onClose={onClose}>
      <p className="muted">{o.warehouse.name}{o.to_warehouse && ` → ${o.to_warehouse.name}`} {o.reason && `· ${o.reason}`}</p>
      <ul className="plain">
        {o.lines.map((l: any) => <li key={l.id}>{l.item.name}: <strong>{l.qty}</strong> {l.item.unit}{l.expected_qty !== null && <span className={l.qty === l.expected_qty ? "muted" : "bad"}> (system had {l.expected_qty})</span>}</li>)}
      </ul>
      {o.status === "open" && can("stock.edit") && <button className="primary" disabled={busy} onClick={async () => (await run(() => api(`stock-orders/${id}/post`, "POST"), "Stock corrected")) && onClose()}>Post count and correct stock</button>}
    </Modal>
  );
}

export default function StockOrders({ title, note, list, types }: { title: string; note: string; list: Kind[]; types: Kind[] }) {
  const { can } = useSession();
  const [adding, setAdding] = useState(false);
  const [viewing, setViewing] = useState<number | null>(null);
  const [filter, setFilter] = useState<Kind>(list[0]);
  return (
    <>
      <PageHead title={title} note={note}>
        {list.length > 1 && <select aria-label="Show" value={filter} onChange={(e) => setFilter(e.target.value as Kind)}>{list.map((t) => <option key={t} value={t}>{label(t)}s</option>)}</select>}
        {can("stock.edit") && <button className="primary" onClick={() => setAdding(true)}>New entry</button>}
      </PageHead>
      <List<any> key={filter} path={`stock-orders?type=${filter}`} columns={[
        { head: "Number", cell: (r) => <button onClick={() => setViewing(r.id)}><Tag>{r.number}</Tag></button> },
        { head: "Date", cell: (r) => day(r.created_at) },
        { head: "Warehouse", cell: (r) => r.warehouse.name + (r.to_warehouse ? ` → ${r.to_warehouse.name}` : "") },
        { head: "Lines", num: true, cell: (r) => r.lines_count },
        { head: "Status", cell: (r) => <Badge value={r.status} /> },
      ]} />
      {adding && <StockOrderForm types={types} onClose={() => setAdding(false)} />}
      {viewing && <OrderDetail id={viewing} onClose={() => setViewing(null)} />}
    </>
  );
}
