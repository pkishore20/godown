"use client";
import Link from "next/link";
import { useState } from "react";
import { useApi, useAll } from "@/lib/api";
import { findByCode } from "@/lib/find";
import { money, qty } from "@/lib/format";
import Scanner from "@/components/Scanner";
import { BinGauge, Stat, Tag, toast } from "@/components/ui";

export default function PhoneItem() {
  const { data: items } = useAll("items");
  const [id, setId] = useState<number | null>(null);
  const { data: item } = useApi<any>(id ? `items/${id}` : null);
  return (
    <>
      <h1>Find item</h1>
      <Scanner onCode={(c) => { const hit = findByCode(items?.data ?? [], c); if (hit) setId(hit.id); else toast(`No item matches “${c}”`, true); }} />
      {item && (
        <>
          <h2>{item.name} <Tag>{item.sku}</Tag></h2>
          <div className="stats" style={{ marginTop: 12 }}>
            <Stat title="On hand" value={<>{qty(item.on_hand)} {item.unit}<BinGauge onHand={item.on_hand} level={item.reorder_level} /></>} />
            <Stat title="Price" value={money(item.sale_price)} />
          </div>
          <ul className="plain card">{item.balances.filter((b: any) => b.qty !== 0).map((b: any) => <li key={b.id}>{b.warehouse.name}{b.batch && ` · ${b.batch.batch_no}`}: <strong>{qty(b.qty)}</strong></li>)}</ul>
          <Link className="button" href={`/items/${item.id}`}>Open item page</Link>
        </>
      )}
    </>
  );
}
