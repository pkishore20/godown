"use client";
import { useState } from "react";
import { stockOrderListPath } from "@/features/stock/api";
import StockOrderDetail from "@/features/stock/components/StockOrderDetail";
import StockOrderForm from "@/features/stock/components/StockOrderForm";
import { Badge } from "@/shared/components/Badge";
import { InventoryAnalytics } from "@/features/items/components/InventoryAnalytics";
import { useFormPage } from "@/shared/components/FormPage";
import { List } from "@/shared/components/List";
import { PageHead } from "@/shared/components/PageHead";
import { Tag } from "@/shared/components/Tag";
import { useSession } from "@/shared/hooks/useSession";
import { label } from "@/shared/lib/format";
import type { StockOrder, StockOrderType } from "@/features/stock/types";

export default function StockOrders({
    title,
    note,
    list,
    types,
}: {
    title: string;
    note?: string;
    list: StockOrderType[];
    types: StockOrderType[];
}) {
    const { can } = useSession();
    const [adding, openForm, closeForm] = useFormPage<true>();
    const [viewing, setViewing] = useState<number | null>(null);
    const [filter, setFilter] = useState<StockOrderType>(list[0]);
    if (adding) return <StockOrderForm types={types} onClose={closeForm} />;
    return (
        <>
            <PageHead title={title} note={note}>
                {list.length > 1 && (
                    <select aria-label="Show" value={filter} onChange={(e) => setFilter(e.target.value as StockOrderType)}>
                        {list.map((t) => (
                            <option key={t} value={t}>
                                {label(t)}s
                            </option>
                        ))}
                    </select>
                )}
                {can("stock.create") && (
                    <button className="primary" onClick={() => openForm(true)}>
                        New entry
                    </button>
                )}
            </PageHead>
            <List<StockOrder>
                key={filter}
                path={stockOrderListPath(filter)}
                analytics={<InventoryAnalytics module="stock" />}
                columns={[
                    {
                        head: "Number", sort: "number",
                        cell: (r) => (
                            <button onClick={() => setViewing(r.id)}>
                                <Tag>{r.number}</Tag>
                            </button>
                        ),
                    },
                    { head: "Warehouse", sort: "warehouse", cell: (r) => r.warehouse.name + (r.to_warehouse ? ` → ${r.to_warehouse.name}` : "") },
                    { head: "Status", sort: "status", cell: (r) => <Badge value={r.status} /> },
                ]}
            />
            {viewing && <StockOrderDetail id={viewing} onClose={() => setViewing(null)} />}
        </>
    );
}
