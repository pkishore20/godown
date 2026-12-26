"use client";
import { useItems } from "@/features/items/hooks/useItems";
import { PageHead } from "@/shared/components/PageHead";
import { Table } from "@/shared/components/Table";
import { Tag } from "@/shared/components/Tag";
import { qty } from "@/shared/lib/format";

export default function UnitsKitsScreen() {
    const { data } = useItems();
    return (
        <>
            <PageHead title="Units & kits" note="Open an item to add a pack size or to define what a kit contains." />
            <Table
                rows={data?.data}
                href={(r) => `/items/${r.id}/edit`}
                columns={[
                    { head: "Code", cell: (r) => <Tag>{r.sku}</Tag> },
                    { head: "Item", cell: (r) => r.name },
                    { head: "Base unit", cell: (r) => r.unit },
                    { head: "Kind", cell: (r) => (r.is_kit ? "Kit" : "Single item") },
                    { head: "On hand", num: true, cell: (r) => (r.is_kit ? "-" : qty(r.on_hand)) },
                ]}
            />
        </>
    );
}
