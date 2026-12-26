"use client";
import { useState } from "react";
import { day, qty } from "@/lib/format";
import { List, PageHead, Tag } from "@/components/ui";

export default function Batches() {
  const [expiring, setExpiring] = useState(false);
  return (
    <>
      <PageHead title="Batches & expiry" note="Soonest expiry first. Sell those first.">
        <button aria-pressed={expiring} className={expiring ? "primary" : undefined} onClick={() => setExpiring(!expiring)}>Expiring soon</button>
      </PageHead>
      <List<any> path={`batches?expiring=${expiring ? 1 : 0}`} href={(r) => `/items/${r.item_id}`} empty="No batches. Tick “Track batches” on an item to start." columns={[
        { head: "Batch", cell: (r) => <Tag>{r.batch_no}</Tag> },
        { head: "Item", cell: (r) => r.item.name },
        { head: "Expiry", cell: (r) => r.expiry_date ? <span className={new Date(r.expiry_date) < new Date() ? "bad" : undefined}>{day(r.expiry_date)}</span> : "-" },
        { head: "On hand", num: true, cell: (r) => `${qty(r.on_hand)} ${r.item.unit}` },
      ]} />
    </>
  );
}
