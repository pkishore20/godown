"use client";
import { useState } from "react";
import { stockOrderListPath } from "@/features/stock/api";
import StockOrderDetail from "@/features/stock/components/StockOrderDetail";
import StockOrderForm from "@/features/stock/components/StockOrderForm";
import { Badge } from "@/shared/components/Badge";
import { List } from "@/shared/components/List";
import { PageHead } from "@/shared/components/PageHead";
import { Tag } from "@/shared/components/Tag";
import { useSession } from "@/shared/hooks/useSession";
import { day, label } from "@/shared/lib/format";
import type { StockOrder, StockOrderType } from "@/features/stock/types";

export default function StockOrders({
    title,
    note,
    list,
    types,
}: {
    title: string;
    note: string;
    list: StockOrderType[];
    types: StockOrderType[];
}) {
    const { can } = useSession();
    const [adding, setAdding] = useState(false);
    const [viewing, setViewing] = useState<number | null>(null);
    const [filter, setFilter] = useState<StockOrderType>(list[0]);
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
                {can("stock.edit") && (
                    <button className="primary" onClick={() => setAdding(true)}>
                        New entry
                    </button>
                )}
            </PageHead>
            <List<StockOrder>
                key={filter}
                path={stockOrderListPath(filter)}
                columns={[
                    {
                        head: "Number",
                        cell: (r) => (
                            <button onClick={() => setViewing(r.id)}>
                                <Tag>{r.number}</Tag>
                            </button>
                        ),
                    },
                    { head: "Date", cell: (r) => day(r.created_at) },
                    { head: "Warehouse", cell: (r) => r.warehouse.name + (r.to_warehouse ? ` → ${r.to_warehouse.name}` : "") },
                    { head: "Lines", num: true, cell: (r) => r.lines_count },
                    { head: "Status", cell: (r) => <Badge value={r.status} /> },
                ]}
            />
            {adding && <StockOrderForm types={types} onClose={() => setAdding(false)} />}
            {viewing && <StockOrderDetail id={viewing} onClose={() => setViewing(null)} />}
        </>
    );
}
