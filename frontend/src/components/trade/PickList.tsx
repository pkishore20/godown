"use client";
import Link from "next/link";
import { api, useApi } from "@/lib/api";
import { qty } from "@/lib/format";
import { Tag, useAction } from "../ui";

export default function PickList({ id }: { id: number }) {
  const { data: o } = useApi<any>(`documents/${id}`);
  const { run } = useAction();
  if (!o) return null;
  const lines = o.lines.filter((l: any) => l.qty > l.fulfilled_qty);
  const picked: Record<string, number> = o.meta?.picked ?? {};
  const done = lines.every((l: any) => picked[l.id]);
  return (
    <section className="card">
      <h2>{o.number} · {o.party?.name}</h2>
      {lines.map((l: any) => (
        <label key={l.id} className="field check">
          <span>{qty(l.qty - l.fulfilled_qty)} {l.unit} · {l.description} <Tag>{l.item.sku}</Tag></span>
          <input type="checkbox" checked={!!picked[l.id]} onChange={(e) => run(() => api(`documents/${id}/progress`, "PUT", { picked: { ...picked, [l.id]: e.target.checked ? l.qty - l.fulfilled_qty : 0 } }))} />
        </label>
      ))}
      {done && <Link className="button primary" href={`/sales/delivery_challan/new?source=${id}`}>Packed: make challan</Link>}
    </section>
  );
}
