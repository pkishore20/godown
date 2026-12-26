"use client";
import Link from "next/link";
import { useState } from "react";
import { api, useApi } from "@/lib/api";
import { DOCS, docPath, type DocType } from "@/lib/docs";
import { day, label, money, qty } from "@/lib/format";
import { useSession } from "../session";
import { Badge, Form, Modal, PageHead, State, Stat, Table, Tag, toast, useAction } from "../ui";
import PaymentForm from "./PaymentForm";
import QrImage from "../QrImage";

export default function DocView({ id }: { id: string }) {
  const { data: doc, error } = useApi<any>(`documents/${id}`);
  const { can } = useSession();
  const { busy, run } = useAction();
  const [modal, setModal] = useState<"pay" | "cancel" | "link" | null>(null);
  const [link, setLink] = useState<any>(null);
  if (!doc) return <State error={error} loading />;

  const type = doc.type as DocType;
  const meta = DOCS[type];
  const open = !["cancelled", "pending_approval", "rejected", "declined"].includes(doc.status);
  const remaining = doc.lines.some((l: any) => l.qty > l.fulfilled_qty);
  const showMoney = meta.module === "sales" || can("costs.view");
  const payable = showMoney && (type === "invoice" || type === "bill");
  const url = link ? `${window.location.origin}${link.path}` : "";

  return (
    <>
      <PageHead title={`${meta.one} ${doc.number}`} note={<><Badge value={doc.status} /> {day(doc.date)} · {doc.party?.name ?? "Walk-in"}</>}>
        {doc.status === "pending_approval" && can("approve") && (
          <>
            <button className="primary" disabled={busy} onClick={() => run(() => api(`documents/${id}/approve`, "POST"), "Approved")}>Approve</button>
            <button disabled={busy} onClick={() => run(() => api(`documents/${id}/reject`, "POST"), "Rejected")}>Reject</button>
          </>
        )}
        {type === "quotation" && doc.status === "sent" && can("sales.edit") && (
          <>
            <button onClick={() => run(() => api(`documents/${id}/progress`, "PUT", { status: "accepted" }), "Marked accepted")}>Customer accepted</button>
            <button onClick={() => run(() => api(`documents/${id}/progress`, "PUT", { status: "declined" }), "Marked declined")}>Declined</button>
          </>
        )}
        {open && can(`${meta.module}.edit`) && remaining && meta.next.map((n) => (
          <Link key={n} className="button" href={`${docPath(n, "new")}?source=${id}`}>Make {DOCS[n].one.toLowerCase()}</Link>
        ))}
        {payable && open && doc.balance > 0 && <button className="primary" onClick={() => setModal("pay")}>{type === "invoice" ? "Receive payment" : "Pay bill"}</button>}
        {type === "invoice" && open && doc.balance > 0 && can("sales.edit") && (
          <button onClick={async () => { const r = await run(() => api(`documents/${id}/payment-link`, "POST")); if (r) { setLink(r); setModal("link"); } }}>Collect by link / QR</button>
        )}
        <a className="button" href={`/print/${id}`} target="_blank">Print</a>
        {type === "invoice" && <a className="button" href={`/print/${id}?size=roll`} target="_blank">80 mm bill</a>}
        {open && can(`${meta.module}.edit`) && <button className="danger" onClick={() => setModal("cancel")}>Cancel</button>}
      </PageHead>

      <div className="stats">
        {showMoney && <Stat title="Total" value={money(doc.total)} />}
        {payable && <Stat title="Still due" value={money(doc.balance)} tone={doc.balance > 0 ? "bad" : "good"} sub={doc.due_date ? `Due ${day(doc.due_date)}` : undefined} />}
        <Stat title="Warehouse" value={doc.warehouse.name} />
        {doc.source && <Stat title="Raised from" value={<Link href={docPath(doc.source.type, doc.source.id)}>{doc.source.number}</Link>} />}
      </div>

      <Table rows={doc.lines} columns={[
        { head: "Item", cell: (l: any) => <><Link href={`/items/${l.item_id}`}>{l.description}</Link> <Tag>{l.item.sku}</Tag>{l.batch && <small> · batch {l.batch.batch_no}</small>}</> },
        { head: "Qty", num: true, cell: (l: any) => `${qty(l.qty)} ${l.unit}` },
        ...(meta.next.length ? [{ head: "Carried forward", num: true, cell: (l: any) => qty(l.fulfilled_qty) }] : []),
        ...(showMoney ? [
          { head: "Price", num: true, cell: (l: any) => money(l.price) },
          { head: "Disc %", num: true, cell: (l: any) => qty(l.discount_pct) },
        ] : []),
        { head: "GST %", num: true, cell: (l: any) => qty(l.tax_rate) },
        ...(showMoney ? [{ head: "Amount", num: true, cell: (l: any) => money(l.total) }] : []),
      ]} />

      <div className="cols">
        <div>
          {doc.children.length > 0 && (
            <div className="card"><h2>Raised from this</h2><ul className="plain">
              {doc.children.map((c: any) => <li key={c.id}><Link href={docPath(c.type, c.id)}>{c.number}</Link> · {DOCS[c.type as DocType].one} · <Badge value={c.status} /></li>)}
            </ul></div>
          )}
          {doc.payments.length > 0 && (
            <div className="card"><h2>Payments</h2><ul className="plain">
              {doc.payments.map((p: any, i: number) => <li key={i}><Tag>{p.number}</Tag> {day(p.date)} · {label(p.method)} · <span className="mono">{money(p.amount)}</span></li>)}
            </ul></div>
          )}
          {(doc.notes || doc.meta?.cancel_reason) && <div className="card">{doc.notes}{doc.meta?.cancel_reason && <p className="bad">Cancelled: {doc.meta.cancel_reason}</p>}</div>}
        </div>
        {showMoney && <div className="card totals">
          <div><span>Taxable</span><span className="mono">{money(doc.taxable)}</span></div>
          {doc.igst > 0 ? <div><span>IGST</span><span className="mono">{money(doc.igst)}</span></div> : (
            <><div><span>CGST</span><span className="mono">{money(doc.cgst)}</span></div><div><span>SGST</span><span className="mono">{money(doc.sgst)}</span></div></>
          )}
          {doc.round_off !== 0 && <div><span>Round off</span><span className="mono">{money(doc.round_off)}</span></div>}
          <div><span>Total</span><span>{money(doc.total)}</span></div>
        </div>}
      </div>

      {modal === "pay" && <PaymentForm direction={type === "invoice" ? "in" : "out"} partyId={doc.party_id} documentId={doc.id} amount={doc.balance} onClose={() => setModal(null)} />}
      {modal === "cancel" && (
        <Modal title={`Cancel ${doc.number}`} onClose={() => setModal(null)}>
          <p>Stock moved by this paper will be put back. The number stays in your books as cancelled.</p>
          <Form fields={[{ name: "reason", label: "Reason", required: true, wide: true }]} submit="Cancel this document"
            onSubmit={async (v) => { await api(`documents/${id}/cancel`, "POST", v); setModal(null); }} />
        </Modal>
      )}
      {modal === "link" && link && (
        <Modal title="Collect payment" onClose={() => setModal(null)}>
          <p>Amount due: <strong>{money(link.amount)}</strong></p>
          <p className="mono" style={{ wordBreak: "break-all" }}>{url}</p>
          <div className="actions">
            <button onClick={() => navigator.clipboard.writeText(url).then(() => toast("Link copied"))}>Copy link</button>
            <a className="button" target="_blank" rel="noreferrer" href={`https://wa.me/${(doc.party?.phone ?? "").replace(/\D/g, "").replace(/^(\d{10})$/, "91$1")}?text=${encodeURIComponent(`Payment for ${doc.number}: ${url}`)}`}>Send on WhatsApp</a>
          </div>
          {link.upi ? <><QrImage text={link.upi} /><p className="muted">Customer scans with any UPI app.</p></> : <p className="muted">Add your UPI ID in Settings, Payments setup to show a QR code.</p>}
        </Modal>
      )}
    </>
  );
}
