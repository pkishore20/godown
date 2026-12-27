"use client";
import Link from "next/link";
import { useState } from "react";
import { InventoryAnalytics } from "@/features/items/components/InventoryAnalytics";
import { itemListPath } from "@/features/items/api";
import { useCategories } from "@/features/items/hooks/useItems";
import { BinGauge } from "@/shared/components/BinGauge";
import { Filter } from "@/shared/components/Filter";
import { List } from "@/shared/components/List";
import { PageHead } from "@/shared/components/PageHead";
import { Tag } from "@/shared/components/Tag";
import { useSession } from "@/shared/hooks/useSession";
import { money, qty } from "@/shared/lib/format";
import type { Item } from "@/features/items/types";

export default function ItemListScreen() {
    const { can } = useSession();
    const [category, setCategory] = useState("");
    const [low, setLow] = useState(false);
    const { data: categories } = useCategories();
    return (
        <>
            <PageHead title="All items">
                {can("items.create") && (
                    <Link className="button primary" href="/items/new">
                        New item
                    </Link>
                )}
            </PageHead>
            <List<Item>
                path={itemListPath(category, low)}
                analytics={<InventoryAnalytics module="items" />}
                tools={
                    <Filter
                        groups={[
                            { key: "category", text: "Category", options: (categories ?? []).map((c) => ({ value: c, text: c })) },
                            { key: "stock", text: "Stock level", options: [{ value: "low", text: "Low stock only" }] },
                        ]}
                        value={{ category, stock: low ? "low" : "" }}
                        onApply={(v) => {
                            setCategory(v.category ?? "");
                            setLow(v.stock === "low");
                        }}
                    />
                }
                href={(r) => `/items/${r.id}`}
                empty={
                    <>
                        No items yet. <Link href="/items/new">Add the first one</Link> or <Link href="/settings/import">import a file</Link>
                        .
                    </>
                }
                columns={[
                    { head: "Code", sort: "sku", cell: (r) => <Tag>{r.sku}</Tag> },
                    { head: "Name", sort: "name", cell: (r) => r.name },
                    { head: "Category", sort: "category", cell: (r) => r.category || "-" },
                    {
                        head: "On hand", sort: "on_hand",
                        num: true,
                        cell: (r) =>
                            r.is_kit ? (
                                "Kit"
                            ) : (
                                <span>
                                    {qty(r.on_hand)} {r.unit}
                                    <BinGauge onHand={r.on_hand} level={r.reorder_level} />
                                </span>
                            ),
                    },
                    { head: "Sale price", sort: "sale_price", num: true, cell: (r) => money(r.sale_price) },
                    { head: "Tax", num: true, cell: (r) => `${r.tax_rate}%` },
                ]}
            />
        </>
    );
}
