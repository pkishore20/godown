"use client";
import Link from "next/link";
import { useState } from "react";
import { useReorder } from "@/features/documents/hooks/useDocuments";
import { PageHead } from "@/shared/components/PageHead";
import { Table } from "@/shared/components/Table";
import { Tag } from "@/shared/components/Tag";
import { useSession } from "@/shared/hooks/useSession";
import { money, qty } from "@/shared/lib/format";
import type { ReorderRow } from "@/features/documents/types";

export default function ReorderScreen() {
    const { data } = useReorder();
    const { can } = useSession();
    const [skip, setSkip] = useState<number[]>([]);
    const [amount, setAmount] = useState<Record<number, string>>({});
    const chosen = (data ?? []).filter((r) => !skip.includes(r.item_id));
    const query = chosen.map((r) => `${r.item_id}:${amount[r.item_id] || r.suggested}`).join(",");
    return (
        <>
            <PageHead title="Reorder list" note="Items at or below their reorder level, after counting what is already on order.">
                {chosen.length > 0 && can("purchases.create") && (
                    <Link className="button primary" href={`/purchases/purchase_order/new?items=${query}`}>
                        Make purchase order ({chosen.length})
                    </Link>
                )}
            </PageHead>
            <Table name="Reorder list"
                rows={data?.map((r) => ({ ...r, id: r.item_id }))}
                empty="Stock is above reorder levels. Nothing to buy today."
                columns={[
                    {
                        head: "Include",
                        cell: (r) => (
                            <input
                                type="checkbox"
                                aria-label={`Include ${r.name}`}
                                checked={!skip.includes(r.id)}
                                onChange={(e) => setSkip(e.target.checked ? skip.filter((x) => x !== r.id) : [...skip, r.id])}
                            />
                        ),
                    },
                    {
                        head: "Item",
                        cell: (r) => (
                            <>
                                <Link href={`/items/${r.id}`}>{r.name}</Link> <Tag>{r.sku}</Tag>
                            </>
                        ),
                    },
                    { head: "On hand", num: true, cell: (r) => qty(r.on_hand) },
                    { head: "On order", num: true, cell: (r) => qty(r.on_order) },
                    { head: "Reorder at", num: true, cell: (r) => qty(r.reorder_level) },
                    {
                        head: "Buy",
                        num: true,
                        cell: (r) => (
                            <input
                                type="number"
                                style={{ width: 96 }}
                                aria-label={`Quantity of ${r.name}`}
                                value={amount[r.id] ?? r.suggested}
                                onChange={(e) => setAmount({ ...amount, [r.id]: e.target.value })}
                            />
                        ),
                    },
                    ...(can("costs.view")
                        ? [
                              {
                                  head: "Cost",
                                  num: true,
                                  cell: (r: ReorderRow) => money((Number(amount[r.item_id]) || r.suggested) * (r.price ?? 0)),
                              },
                          ]
                        : []),
                ]}
            />
        </>
    );
}
