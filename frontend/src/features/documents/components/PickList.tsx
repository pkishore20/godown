"use client";
import Link from "next/link";
import { savePicked } from "@/features/documents/api";
import { useDoc } from "@/features/documents/hooks/useDocuments";
import { Tag } from "@/shared/components/Tag";
import { useAction } from "@/shared/hooks/useAction";
import { qty } from "@/shared/lib/format";

export default function PickList({ id }: { id: number }) {
    const { data: o } = useDoc(id);
    const { run } = useAction();
    if (!o) return null;
    const lines = o.lines.filter((l) => l.qty > l.fulfilled_qty);
    const picked: Record<string, number> = o.meta?.picked ?? {};
    const done = lines.every((l) => picked[l.id]);
    return (
        <section className="card">
            <h2>
                {o.number} · {o.party?.name}
            </h2>
            {lines.map((l) => (
                <label key={l.id} className="field check">
                    <span>
                        {qty(l.qty - l.fulfilled_qty)} {l.item && l.unit} · {l.description} {l.item && <Tag>{l.item.sku}</Tag>}
                    </span>
                    <input
                        type="checkbox"
                        checked={!!picked[l.id]}
                        onChange={(e) => run(() => savePicked(id, { ...picked, [l.id]: e.target.checked ? l.qty - l.fulfilled_qty : 0 }))}
                    />
                </label>
            ))}
            {done && (
                <Link className="button primary" href={`/sales/delivery_challan/new?source=${id}`}>
                    Packed: make challan
                </Link>
            )}
        </section>
    );
}
