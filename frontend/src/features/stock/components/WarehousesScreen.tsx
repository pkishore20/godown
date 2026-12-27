"use client";
import { useState } from "react";
import { WAREHOUSES, stockListPath } from "@/features/stock/api";
import { InventoryAnalytics } from "@/features/items/components/InventoryAnalytics";
import { useBranches, useWarehouses } from "@/features/stock/hooks/useStock";
import { Crud } from "@/shared/components/Crud";
import { Filter } from "@/shared/components/Filter";
import { List } from "@/shared/components/List";
import { useSession } from "@/shared/hooks/useSession";
import { money, qty } from "@/shared/lib/format";
import type { StockBalance } from "@/features/stock/types";

export default function WarehousesScreen() {
    const { can } = useSession();
    const { data: branches } = useBranches();
    const { data: warehouses } = useWarehouses();
    const [at, setAt] = useState("");
    const figures = <InventoryAnalytics module="stock" />;
    const onHand = (
        <div className="second-table">
                <List<StockBalance>
                    key={at}
                    tools={
                        <Filter
                            groups={[{ key: "warehouse_id", text: "Warehouse", options: (warehouses ?? []).map((w) => ({ value: String(w.id), text: w.name })) }]}
                            value={{ warehouse_id: at }}
                            onApply={(v) => setAt(v.warehouse_id ?? "")}
                        />
                    }
                    path={stockListPath(at)}
                    href={(r) => `/items/${r.item_id}`}
                    empty="No stock yet."
                    columns={[
                        { head: "Item", sort: "item", cell: (r) => r.item.name },
                        { head: "Warehouse", sort: "warehouse", cell: (r) => r.warehouse.name },
                        { head: "Qty", sort: "qty", num: true, cell: (r) => `${qty(r.qty)} ${r.item.unit}` },
                    ]}
                />
        </div>
    );
    return (
        <>
            {can("settings.manage") ? (
                <Crud
                    asPage
                    above={figures}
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
                        { head: "Items in stock", num: true, cell: (r) => r.sku_count },
                        { head: "Value", num: true, cell: (r) => money(r.value) },
                    ]}
                >
                    {onHand}
                </Crud>
            ) : (
                <>
                    <h1 className="sr-only">Warehouses</h1>
                    {figures}
                    {onHand}
                </>
            )}
        </>
    );
}
