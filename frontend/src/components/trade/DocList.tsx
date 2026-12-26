"use client";
import Link from "next/link";
import { useState } from "react";
import { DOCS, docPath, type DocType } from "@/lib/docs";
import { day, label, money } from "@/lib/format";
import { useSession } from "../session";
import { Badge, List, PageHead, Tag } from "../ui";

export default function DocList({ type }: { type: DocType }) {
  const meta = DOCS[type];
  const { can } = useSession();
  const [status, setStatus] = useState("");
  const showMoney = meta.module === "sales" || can("costs.view");
  const statuses = type === "invoice" || type === "bill" ? ["unpaid", "partial", "paid", "cancelled"]
    : ["sent", "confirmed", "partial", "closed", "posted", "pending_approval", "cancelled"];
  return (
    <>
      <PageHead title={meta.title}>
        <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          {statuses.map((s) => <option key={s} value={s}>{label(s)}</option>)}
        </select>
        {can(`${meta.module}.edit`) && <Link className="button primary" href={docPath(type, "new")}>New {meta.one.toLowerCase()}</Link>}
      </PageHead>
      <List<any>
        path={`documents?type=${type}&status=${status}`}
        search="Search by number or name"
        empty={`No ${meta.title.toLowerCase()} yet.`}
        href={(r) => docPath(type, r.id)}
        columns={[
          { head: "Number", cell: (r) => <Tag>{r.number}</Tag> },
          { head: "Date", cell: (r) => day(r.date) },
          { head: meta.party === "customer" ? "Customer" : "Supplier", cell: (r) => r.party?.name ?? "Walk-in" },
          { head: "Status", cell: (r) => <Badge value={r.status} /> },
          ...(showMoney ? [{ head: "Amount", num: true, cell: (r: any) => money(r.total) }] : []),
          ...(showMoney && (type === "invoice" || type === "bill") ? [{ head: "Due", num: true, cell: (r: any) => money(r.balance) }] : []),
        ]}
      />
    </>
  );
}
