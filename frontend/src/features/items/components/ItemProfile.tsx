"use client";
import Link from "next/link";
import { useState } from "react";
import { itemLedgerPath } from "@/features/items/api";
import type { ItemDetail, LedgerRow } from "@/features/items/types";
import { BinGauge } from "@/shared/components/BinGauge";
import { List } from "@/shared/components/List";
import { Table } from "@/shared/components/Table";
import { useSession } from "@/shared/hooks/useSession";
import { day, label, money, qty } from "@/shared/lib/format";

/** Stock, cost and movements of one item: the body of the item page, also shown in a popup. */
export default function ItemProfile({ i }: { i: ItemDetail }) {
    const { can } = useSession();
    const id = String(i.id);
    const [tab, setTab] = useState<"stock" | "ledger">("stock");
    return (
        <>
            <section className="card doc-info">
                <div>
                    <span>On hand</span>
                    <b>
                        {qty(i.on_hand)} {i.unit}
                    </b>
                    <BinGauge onHand={i.on_hand} level={i.reorder_level} />
                </div>
                <div>
                    <span>Sale price</span>
                    <b>{money(i.sale_price)}</b>
                </div>
                {can("costs.view") && (
                    <div>
                        <span>Average cost</span>
                        <b>{money(i.avg_cost)}</b>
                    </div>
                )}
                <div>
                    <span>Reorder level</span>
                    <b>{qty(i.reorder_level)}</b>
                </div>
            </section>
            <div className="tabs" role="tablist">
                {(["stock", "ledger"] as const).map((t) => (
                    <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? "primary" : undefined} onClick={() => setTab(t)}>
                        {t === "stock" ? "Where it is" : "Stock ledger"}
                    </button>
                ))}
            </div>
            {tab === "stock" ? (
                <>
                    {i.is_kit && (
                        <>
                            <h2>Kit contents</h2>
                            <Table
                                rows={i.components}
                                columns={[
                                    {
                                        head: "Item",
                                        cell: (c) => <Link href={`/items/${c.item_id}`}>{c.item.name}</Link>,
                                    },
                                    { head: "Qty", num: true, cell: (c) => qty(c.qty) },
                                ]}
                            />
                        </>
                    )}
                    <Table
                        rows={i.balances.filter((b) => b.qty !== 0)}
                        empty="No stock held."
                        columns={[
                            { head: "Warehouse", cell: (b) => b.warehouse.name },
                            {
                                head: "Batch",
                                cell: (b) => (b.batch ? `${b.batch.batch_no} (exp ${day(b.batch.expiry_date)})` : "-"),
                            },
                            {
                                head: "Qty",
                                num: true,
                                cell: (b) => `${qty(b.qty)} ${i.unit}`,
                            },
                        ]}
                    />
                </>
            ) : (
                <List<LedgerRow>
                    path={itemLedgerPath(id)}
                    empty="No movements yet."
                    columns={[
                        { head: "When", sort: "date", cell: (m) => day(m.created_at) },
                        { head: "Why", sort: "reason", cell: (m) => label(m.reason) },
                        {
                            head: "Warehouse",
                            sort: "warehouse",
                            cell: (m) => m.warehouse.name,
                        },
                        { head: "By", cell: (m) => m.user?.name ?? "System" },
                        {
                            head: "Change",
                            sort: "qty",
                            num: true,
                            cell: (m) => (
                                <span className={m.qty < 0 ? "bad" : "good"}>
                                    {m.qty > 0 ? "+" : ""}
                                    {qty(m.qty)}
                                </span>
                            ),
                        },
                        { head: "Balance", num: true, cell: (m) => qty(m.running) },
                    ]}
                />
            )}
        </>
    );
}
