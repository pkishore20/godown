"use client";
import Link from "next/link";
import { useState } from "react";
import { useApi } from "@/lib/api";
import { DOCS, docPath, type DocType } from "@/lib/docs";
import { day, label, money, STATES } from "@/lib/format";
import { useSession } from "../session";
import { Badge, Crud, PageHead, State, Stat, Table, Tag, type Field } from "../ui";
import PaymentForm from "./PaymentForm";

export function PartyList({ type }: { type: "customer" | "supplier" }) {
  const base = type === "customer" ? "/sales/customers" : "/purchases/suppliers";
  const { data: lists } = useApi<any[]>("price-lists");
  const { can } = useSession();
  const showDues = type === "customer" || can("costs.view");
  const fields: Field[] = [
    { name: "name", label: "Name", required: true },
    { name: "phone", label: "Phone" },
    { name: "email", label: "Email", type: "email" },
    { name: "gstin", label: "GSTIN", hint: "15 characters, capitals" },
    { name: "state_code", label: "State", type: "select", options: STATES },
    { name: "payment_terms_days", label: "Credit days", type: "number" },
    { name: "credit_limit", label: "Credit limit (0 = none)", type: "number" },
    { name: "opening_balance", label: "Opening balance", type: "number" },
    ...(type === "customer" ? [{ name: "price_list_id", label: "Price list", type: "select" as const, options: (lists ?? []).map((l) => [l.id, l.name] as [number, string]) }] : []),
    { name: "address", label: "Address", type: "textarea" },
  ];
  return (
    <Crud title={type === "customer" ? "Customers" : "Suppliers"} path="parties" filter={`type=${type}`} search="Search by name or phone"
      addLabel={`Add ${type}`} initial={{ type, payment_terms_days: 0, credit_limit: 0, opening_balance: 0 }} fields={fields}
      columns={[
        { head: "Name", cell: (r) => <Link href={`${base}/${r.id}`}>{r.name}</Link> },
        { head: "Phone", cell: (r) => r.phone || "-" },
        { head: "GSTIN", cell: (r) => r.gstin ? <Tag>{r.gstin}</Tag> : "-" },
        ...(showDues ? [{ head: type === "customer" ? "They owe" : "You owe", num: true, cell: (r: any) => (r.due < 0 ? `Advance ${money(-r.due)}` : money(r.due)) }] : []),
      ]} />
  );
}

export function PartyPage({ id }: { id: string }) {
  const { data: p, error } = useApi<any>(`parties/${id}`);
  const { can } = useSession();
  const [pay, setPay] = useState(false);
  if (!p) return <State error={error} loading />;
  const sales = p.type === "customer";
  const showMoney = sales || can("costs.view");
  return (
    <>
      <PageHead title={p.name} note={[p.phone, p.gstin, p.address].filter(Boolean).join(" · ")}>
        {can(`${sales ? "sales" : "purchases"}.edit`) && <button className="primary" onClick={() => setPay(true)}>{sales ? "Receive payment" : "Make payment"}</button>}
      </PageHead>
      <div className="stats">
        {showMoney && <Stat title={p.due < 0 ? "Advance held" : sales ? "They owe you" : "You owe them"} value={money(Math.abs(p.due))} tone={p.due > 0 ? "bad" : "good"} />}
        <Stat title="Credit limit" value={p.credit_limit ? money(p.credit_limit) : "None"} />
        <Stat title="Credit days" value={p.payment_terms_days} />
      </div>
      <h2>Documents</h2>
      <Table rows={p.documents} href={(d: any) => docPath(d.type as DocType, d.id)} columns={[
        { head: "Number", cell: (d: any) => <Tag>{d.number}</Tag> },
        { head: "Type", cell: (d: any) => DOCS[d.type as DocType].one },
        { head: "Date", cell: (d: any) => day(d.date) },
        { head: "Status", cell: (d: any) => <Badge value={d.status} /> },
        ...(showMoney ? [{ head: "Amount", num: true, cell: (d: any) => money(d.total) }] : []),
      ]} />
      {showMoney && <><h2>Payments</h2>
      <Table rows={p.payments} columns={[
        { head: "Number", cell: (x: any) => <a href={`/print/payment/${x.id}`} target="_blank"><Tag>{x.number}</Tag></a> },
        { head: "Date", cell: (x: any) => day(x.date) },
        { head: "Method", cell: (x: any) => label(x.method) },
        { head: "Status", cell: (x: any) => <Badge value={x.status} /> },
        { head: "Amount", num: true, cell: (x: any) => money(x.amount) },
      ]} /></>}
      {pay && <PaymentForm direction={sales ? "in" : "out"} partyId={p.id} onClose={() => setPay(false)} />}
    </>
  );
}
