"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { itemLedgerPath } from "@/features/items/api";
import { useItem } from "@/features/items/hooks/useItems";
import { BinGauge } from "@/shared/components/BinGauge";
import { List } from "@/shared/components/List";
import { PageHead } from "@/shared/components/PageHead";
import { AnalyticsPanel, Stat } from "@/shared/components/Stat";
import { State } from "@/shared/components/State";
import { Table } from "@/shared/components/Table";
import { Tag } from "@/shared/components/Tag";
import { useSession } from "@/shared/hooks/useSession";
import { day, label, money, qty } from "@/shared/lib/format";
import type { LedgerRow } from "@/features/items/types";

export default function ItemScreen() {
    const { id } = useParams<{ id: string }>();
    const { can } = useSession();
    const { data: i, error } = useItem(id);
    const [tab, setTab] = useState<"stock" | "ledger">("stock");
    if (!i) return <State error={error} loading />;
    return (
        <>
            <PageHead
                title={i.name}
                note={
                    <>
                        <Tag>{i.sku}</Tag> {i.category} {i.hsn && `· HSN ${i.hsn}`} · GST {i.tax_rate}%
                    </>
                }
            >
                {can("items.edit") && (
                    <Link className="button" href={`/items/${id}/edit`}>
                        Edit item
                    </Link>
                )}
                <Link className="button" href={`/items/labels?item=${id}`}>
                    Print labels
                </Link>
            </PageHead>
            <AnalyticsPanel>
                <div className="stats">
                    <Stat
                        title="On hand"
                        value={
                            <>
                                {qty(i.on_hand)} {i.unit}
                                <BinGauge onHand={i.on_hand} level={i.reorder_level} />
                            </>
                        }
                    />
                    <Stat title="Sale price" value={money(i.sale_price)} />
                    {can("costs.view") && <Stat title="Average cost" value={money(i.avg_cost)} />}
                    <Stat title="Reorder level" value={qty(i.reorder_level)} />
                </div>
            </AnalyticsPanel>
            <div className="tabs" role="tablist">
                {(["stock", "ledger"] as const).map((t) => (
                    <button
                        key={t}
                        role="tab"
                        aria-selected={tab === t}
                        className={tab === t ? "primary" : undefined}
                        onClick={() => setTab(t)}
                    >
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
                                    { head: "Item", cell: (c) => <Link href={`/items/${c.item_id}`}>{c.item.name}</Link> },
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
                            { head: "Batch", cell: (b) => (b.batch ? `${b.batch.batch_no} (exp ${day(b.batch.expiry_date)})` : "-") },
                            { head: "Qty", num: true, cell: (b) => `${qty(b.qty)} ${i.unit}` },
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
                        { head: "Warehouse", sort: "warehouse", cell: (m) => m.warehouse.name },
                        { head: "By", cell: (m) => m.user?.name ?? "System" },
                        {
                            head: "Change", sort: "qty",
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
