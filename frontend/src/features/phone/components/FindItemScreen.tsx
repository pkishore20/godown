"use client";
import Link from "next/link";
import { useState } from "react";
import { useItem, useItems } from "@/features/items/hooks/useItems";
import { BinGauge } from "@/shared/components/BinGauge";
import Scanner from "@/shared/components/Scanner";
import { Stat } from "@/shared/components/Stat";
import { Tag } from "@/shared/components/Tag";
import { findByCode } from "@/shared/lib/find";
import { money, qty } from "@/shared/lib/format";
import { toast } from "@/shared/lib/toast";

export default function FindItemScreen() {
    const { data: items } = useItems();
    const [id, setId] = useState<number | null>(null);
    const { data: item } = useItem(id);
    return (
        <>
            <h1>Find item</h1>
            <Scanner
                onCode={(c) => {
                    const hit = findByCode(items?.data ?? [], c);
                    if (hit) setId(hit.id);
                    else toast(`No item matches “${c}”`, true);
                }}
            />
            {item && (
                <>
                    <h2>
                        {item.name} <Tag>{item.sku}</Tag>
                    </h2>
                    <div className="stats" style={{ marginTop: 12 }}>
                        <Stat
                            title="On hand"
                            value={
                                <>
                                    {qty(item.on_hand)} {item.unit}
                                    <BinGauge onHand={item.on_hand} level={item.reorder_level} />
                                </>
                            }
                        />
                        <Stat title="Price" value={money(item.sale_price)} />
                    </div>
                    <ul className="plain card">
                        {item.balances
                            .filter((b) => b.qty !== 0)
                            .map((b) => (
                                <li key={b.id}>
                                    {b.warehouse.name}
                                    {b.batch && ` · ${b.batch.batch_no}`}: <strong>{qty(b.qty)}</strong>
                                </li>
                            ))}
                    </ul>
                    <Link className="button" href={`/items/${item.id}`}>
                        Open item page
                    </Link>
                </>
            )}
        </>
    );
}
