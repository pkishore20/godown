"use client";
import { useState } from "react";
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
            <PageHead title="Batches & expiry" note="Soonest expiry first. Sell those first.">
                <button aria-pressed={expiring} className={expiring ? "primary" : undefined} onClick={() => setExpiring(!expiring)}>
                    Expiring soon
                </button>
            </PageHead>
            <List<Batch>
                path={batchListPath(expiring)}
                href={(r) => `/items/${r.item_id}`}
                empty="No batches. Tick “Track batches” on an item to start."
                columns={[
                    { head: "Batch", cell: (r) => <Tag>{r.batch_no}</Tag> },
                    { head: "Item", cell: (r) => r.item.name },
                    {
                        head: "Expiry",
                        cell: (r) =>
                            r.expiry_date ? (
                                <span className={new Date(r.expiry_date) < new Date() ? "bad" : undefined}>{day(r.expiry_date)}</span>
                            ) : (
                                "-"
                            ),
                    },
                    { head: "On hand", num: true, cell: (r) => `${qty(r.on_hand)} ${r.item.unit}` },
                ]}
            />
        </>
    );
}
