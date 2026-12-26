"use client";
import { useState } from "react";
import { WAREHOUSES, stockListPath } from "@/features/stock/api";
import { useBranches, useWarehouses } from "@/features/stock/hooks/useStock";
import { Crud } from "@/shared/components/Crud";
import { List } from "@/shared/components/List";
import { Tag } from "@/shared/components/Tag";
import { useSession } from "@/shared/hooks/useSession";
import { day, money, qty } from "@/shared/lib/format";
import type { StockBalance } from "@/features/stock/types";

export default function WarehousesScreen() {
    const { can } = useSession();
    const { data: branches } = useBranches();
    const { data: warehouses } = useWarehouses();
    const [at, setAt] = useState("");
    return (
        <>
            {can("settings.manage") ? (
                <Crud
                    title="Warehouses"
                    path={WAREHOUSES}
                    addLabel="Add warehouse"
                    initial={{ is_active: true }}
                    fields={[
                        { name: "name", label: "Name", required: true },
                        { name: "code", label: "Short code", required: true },
                        {
                            name: "branch_id",
                            label: "Branch",
                            type: "select",
                            required: true,
                            options: (branches ?? []).map((b) => [b.id, b.name]),
                        },
                        { name: "is_active", label: "Active", type: "checkbox" },
                    ]}
                    columns={[
                        { head: "Name", cell: (r) => r.name },
                        { head: "Code", cell: (r) => <Tag>{r.code}</Tag> },
                        { head: "Branch", cell: (r) => r.branch?.name },
                        { head: "Items in stock", num: true, cell: (r) => r.sku_count },
                        { head: "Value", num: true, cell: (r) => money(r.value) },
                    ]}
                />
            ) : (
                <h1>Warehouses</h1>
            )}
            <h2>Stock on hand</h2>
            <select className="search" aria-label="Warehouse" value={at} onChange={(e) => setAt(e.target.value)}>
                <option value="">All warehouses</option>
                {warehouses?.map((w) => (
                    <option key={w.id} value={w.id}>
                        {w.name}
                    </option>
                ))}
            </select>
            <List<StockBalance>
                key={at}
                path={stockListPath(at)}
                href={(r) => `/items/${r.item_id}`}
                empty="No stock yet."
                columns={[
                    { head: "Item", cell: (r) => r.item.name },
                    { head: "Warehouse", cell: (r) => r.warehouse.name },
                    { head: "Batch", cell: (r) => (r.batch ? `${r.batch.batch_no} · ${day(r.batch.expiry_date)}` : "-") },
                    { head: "Qty", num: true, cell: (r) => `${qty(r.qty)} ${r.item.unit}` },
                    ...(can("costs.view")
                        ? [{ head: "Value", num: true, cell: (r: StockBalance) => money(r.qty * (r.item.avg_cost ?? 0)) }]
                        : []),
                ]}
            />
        </>
    );
}
