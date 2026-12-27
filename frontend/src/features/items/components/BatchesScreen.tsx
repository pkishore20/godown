"use client";
import { useState } from "react";
import { InventoryAnalytics } from "@/features/items/components/InventoryAnalytics";
import { batchListPath } from "@/features/items/api";
import { List } from "@/shared/components/List";
import { PageHead } from "@/shared/components/PageHead";
import { Tag } from "@/shared/components/Tag";
import { day, qty } from "@/shared/lib/format";
import type { Batch } from "@/features/items/types";

export default function BatchesScreen() {
    const [expiring, setExpiring] = useState(false);
    return (
        <>
            <PageHead title="Batches & expiry">
                <button aria-pressed={expiring} className={expiring ? "primary" : undefined} onClick={() => setExpiring(!expiring)}>
                    Expiring soon
                </button>
            </PageHead>
            <List<Batch>
                keepOrder
                analytics={<InventoryAnalytics module="items" />}
                path={batchListPath(expiring)}
                href={(r) => `/items/${r.item_id}`}
                empty="No batches. Tick “Track batches” on an item to start."
                columns={[
                    { head: "Batch", sort: "batch", cell: (r) => <Tag>{r.batch_no}</Tag> },
                    { head: "Code", cell: (r) => r.item.sku },
                    { head: "Item", sort: "item", cell: (r) => r.item.name },
                    {
                        head: "Expiry", sort: "expiry",
                        cell: (r) =>
                            r.expiry_date ? (
                                <span className={new Date(r.expiry_date) < new Date() ? "bad" : undefined}>{day(r.expiry_date)}</span>
                            ) : (
                                "-"
                            ),
                    },
                    { head: "On hand", sort: "on_hand", num: true, cell: (r) => `${qty(r.on_hand)} ${r.item.unit}` },
                    { head: "Status", cell: (r) => (!r.expiry_date ? "No expiry" : new Date(r.expiry_date) < new Date() ? "Expired" : "In date") },
                ]}
            />
        </>
    );
}
