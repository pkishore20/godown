"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import { day, label, money } from "@/lib/format";
import { Badge, List, PageHead, Tag, useAction } from "../ui";
import PaymentForm from "./PaymentForm";

export default function Payments({ direction }: { direction: "in" | "out" }) {
  const [open, setOpen] = useState(false);
  const { run } = useAction();
  const title = direction === "in" ? "Payments received" : "Payments made";
  return (
    <>
      <PageHead title={title}><button className="primary" onClick={() => setOpen(true)}>Record payment</button></PageHead>
      <List<any> path={`payments?direction=${direction}`} empty="No payments recorded yet." columns={[
        { head: "Number", cell: (r) => <Tag>{r.number}</Tag> },
        { head: "Date", cell: (r) => day(r.date) },
        { head: direction === "in" ? "From" : "To", cell: (r) => r.party?.name ?? "Walk-in" },
        { head: "Method", cell: (r) => label(r.method) },
        { head: "Status", cell: (r) => <Badge value={r.status} /> },
        { head: "Amount", num: true, cell: (r) => money(r.amount) },
        { head: "Actions", cell: (r) => (
          <span className="actions">
            <a className="button" href={`/print/payment/${r.id}`} target="_blank">Receipt</a>
            {r.status === "posted" && <button className="danger" onClick={() => window.confirm(`Cancel ${r.number}? The amount becomes due again.`) && run(() => api(`payments/${r.id}/cancel`, "POST"), "Payment cancelled")}>Cancel</button>}
          </span>
        ) },
      ]} />
      {open && <PaymentForm direction={direction} onClose={() => setOpen(false)} />}
    </>
  );
}
