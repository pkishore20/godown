"use client";
import Link from "next/link";
import { useState } from "react";
import { answerQuotation, approveDoc, cancelDoc, createPaymentLink, rejectDoc } from "@/features/documents/api";
import { useDoc } from "@/features/documents/hooks/useDocuments";
import { ActivityModal } from "@/features/parties/components/ActivityModal";
import { useFormPage } from "@/shared/components/FormPage";
import PaymentForm from "@/features/payments/components/PaymentForm";
import { Badge } from "@/shared/components/Badge";
import { Form } from "@/shared/components/Form";
import { Modal } from "@/shared/components/Modal";
import { PageHead } from "@/shared/components/PageHead";
import { PrintMenu } from "@/shared/components/PrintMenu";
import { printInFrame } from "@/shared/lib/print";
import QrImage from "@/shared/components/QrImage";
import { State } from "@/shared/components/State";
import { Table } from "@/shared/components/Table";
import { Tag } from "@/shared/components/Tag";
import { DOCS, docPath } from "@/shared/constants/documents";
import { useAction } from "@/shared/hooks/useAction";
import { useSession } from "@/shared/hooks/useSession";
import { day, label, money, qty } from "@/shared/lib/format";
import { toast } from "@/shared/lib/toast";
import type { DocLine, PaymentLink } from "@/features/documents/types";
import type { DocType } from "@/shared/types";

export default function DocView({ id }: { id: string }) {
    const { data: doc, error } = useDoc(id);
    const { can } = useSession();
    const { busy, run } = useAction();
    const [modal, setModal] = useState<"cancel" | "link" | "log" | null>(null);
    const [paying, openPay, closePay] = useFormPage<true>();
    const [link, setLink] = useState<PaymentLink | null>(null);
    if (!doc) return <State error={error} loading />;

    const type = doc.type as DocType;
    const meta = DOCS[type];
    const open = !["cancelled", "pending_approval", "rejected", "declined"].includes(doc.status);
    const remaining = doc.lines.some((l) => l.qty > l.fulfilled_qty);
    const showMoney = meta.module === "sales" || can("costs.view");
    const payable = showMoney && (type === "invoice" || type === "bill");
    const url = link ? `${window.location.origin}${link.path}` : "";

    if (paying)
        return (
            <PaymentForm
                direction={type === "invoice" ? "in" : "out"}
                partyId={doc.party_id ?? undefined}
                documentId={doc.id}
                amount={doc.balance}
                onClose={closePay}
            />
        );
    return (
        <>
            <PageHead
                title={`${meta.one} ${doc.number}`}
                note={
                    <>
                        <Badge value={doc.status} /> {day(doc.date)} · {doc.party?.name ?? "Walk-in"}
                    </>
                }
            >
                {doc.status === "pending_approval" && can("approve") && (
                    <>
                        <button className="primary" disabled={busy} onClick={() => run(() => approveDoc(id), "Approved")}>
                            Approve
                        </button>
                        <button disabled={busy} onClick={() => run(() => rejectDoc(id), "Rejected")}>
                            Reject
                        </button>
                    </>
                )}
                {type === "quotation" && doc.status === "sent" && can("sales.edit") && (
                    <>
                        <button onClick={() => run(() => answerQuotation(id, "accepted"), "Marked accepted")}>Customer accepted</button>
                        <button onClick={() => run(() => answerQuotation(id, "declined"), "Marked declined")}>Declined</button>
                    </>
                )}
                {open &&
                    can(`${meta.module}.create`) &&
                    remaining &&
                    meta.next.map((n) => (
                        <Link key={n} className="button" href={`${docPath(n, "new")}?source=${id}`}>
                            Make {DOCS[n].one.toLowerCase()}
                        </Link>
                    ))}
                {payable && open && doc.balance > 0 && (can(`${meta.module}.create`) || can("accounts.create")) && (
                    <button className="primary" onClick={() => openPay(true)}>
                        {type === "invoice" ? "Receive payment" : "Pay bill"}
                    </button>
                )}
                {type === "invoice" && open && doc.balance > 0 && can("sales.create") && (
                    <button
                        onClick={async () => {
                            const r = await run(() => createPaymentLink(id));
                            if (r) {
                                setLink(r);
                                setModal("link");
                            }
                        }}
                    >
                        Collect by link / QR
                    </button>
                )}
                {can(`${meta.module}.activity`) && <button onClick={() => setModal("log")}>Activity log</button>}
                <PrintMenu onPick={(size) => printInFrame(`/print/${id}?size=${size}&auto=1`)} />
                {open && can(`${meta.module}.delete`) && (
                    <button className="danger" onClick={() => setModal("cancel")}>
                        Cancel
                    </button>
                )}
            </PageHead>

            <div className="doc-page">
                <div className="doc-main">
                    <Table
                        rows={doc.lines}
                        columns={[
                            {
                                head: "Item",
                                cell: (l: DocLine) => (
                                    <>
                                        {l.item ? <Link href={`/items/${l.item_id}`}>{l.description}</Link> : l.description}{" "}
                                        {l.item && <Tag>{l.item.sku}</Tag>}
                                        {l.batch && <small> · batch {l.batch.batch_no}</small>}
                                    </>
                                ),
                            },
                            { head: "Qty", num: true, cell: (l: DocLine) => (l.item ? `${qty(l.qty)} ${l.unit}` : qty(l.qty)) },
                            ...(meta.next.length ? [{ head: "Carried forward", num: true, cell: (l: DocLine) => qty(l.fulfilled_qty) }] : []),
                            ...(showMoney
                                ? [
                                      { head: "Price", num: true, cell: (l: DocLine) => money(l.price) },
                                      { head: "Discount (₹)", num: true, cell: (l: DocLine) => money(l.qty * l.price - l.taxable) },
                                  ]
                                : []),
                            { head: "GST %", num: true, cell: (l: DocLine) => qty(l.tax_rate) },
                            ...(showMoney ? [{ head: "Amount", num: true, cell: (l: DocLine) => money(l.total) }] : []),
                        ]}
                    />
                    {doc.children.length > 0 && (
                        <div className="card">
                            <h2>Raised from this</h2>
                            <ul className="plain">
                                {doc.children.map((c) => (
                                    <li key={c.id}>
                                        <Link href={docPath(c.type, c.id)}>{c.number}</Link> · {DOCS[c.type as DocType].one} ·{" "}
                                        <Badge value={c.status} />
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                    {(doc.notes || doc.meta?.cancel_reason) && (
                        <div className="card">
                            {doc.notes}
                            {doc.meta?.cancel_reason && <p className="bad">Cancelled: {doc.meta.cancel_reason}</p>}
                        </div>
                    )}
                </div>
                <aside className="doc-side">
                    <section className="card doc-summary">
                        <h2>Summary</h2>
                        <dl className="facts-rows">
                            <div>
                                <dt>Warehouse</dt>
                                <dd>{doc.warehouse.name}</dd>
                            </div>
                            {payable && doc.due_date && doc.status !== "cancelled" && (
                                <div>
                                    <dt>Due date</dt>
                                    <dd>{day(doc.due_date)}</dd>
                                </div>
                            )}
                            {doc.source && (
                                <div>
                                    <dt>Raised from</dt>
                                    <dd>
                                        <Link href={docPath(doc.source.type, doc.source.id)}>{doc.source.number}</Link>
                                    </dd>
                                </div>
                            )}
                        </dl>
                        {showMoney && (
                            <div className="totals">
                                <div>
                                    <span>Taxable</span>
                                    <span className="mono">{money(doc.taxable)}</span>
                                </div>
                                {doc.igst > 0 ? (
                                    <div>
                                        <span>IGST</span>
                                        <span className="mono">{money(doc.igst)}</span>
                                    </div>
                                ) : (
                                    <>
                                        <div>
                                            <span>CGST</span>
                                            <span className="mono">{money(doc.cgst)}</span>
                                        </div>
                                        <div>
                                            <span>SGST</span>
                                            <span className="mono">{money(doc.sgst)}</span>
                                        </div>
                                    </>
                                )}
                                {doc.shipping > 0 && (
                                    <div>
                                        <span>Shipping charges</span>
                                        <span className="mono">{money(doc.shipping)}</span>
                                    </div>
                                )}
                                {doc.round_off !== 0 && (
                                    <div>
                                        <span>Round off</span>
                                        <span className="mono">{money(doc.round_off)}</span>
                                    </div>
                                )}
                                <div>
                                    <span>Total</span>
                                    <span>{money(doc.total)}</span>
                                </div>
                            </div>
                        )}
                        {payable && doc.status !== "cancelled" && (
                            <div className={`due-box ${doc.balance > 0 ? "bad" : "good"}`}>
                                <span>Still due</span>
                                <b>{money(doc.balance)}</b>
                            </div>
                        )}
                    </section>
                    {doc.payments.length > 0 && (
                        <div className="card">
                            <h2>Payments</h2>
                            <ul className="plain">
                                {doc.payments.map((p, i) => (
                                    <li key={i}>
                                        <Tag>{p.number}</Tag> {day(p.date)} · {label(p.method)} · <span className="mono">{money(p.amount)}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                </aside>
            </div>
            {modal === "log" && <ActivityModal path={`documents/${doc.id}/activity`} name={doc.number} onClose={() => setModal(null)} />}
            {modal === "cancel" && (
                <Modal title={`Cancel ${doc.number}`} onClose={() => setModal(null)}>
                    <p>Stock moved by this paper will be put back. The number stays in your books as cancelled.</p>
                    <Form
                        fields={[{ name: "reason", label: "Reason", required: true, wide: true }]}
                        submit="Cancel this document"
                        onSubmit={async (v) => {
                            await cancelDoc(id, v.reason);
                            setModal(null);
                        }}
                    />
                </Modal>
            )}
            {modal === "link" && link && (
                <Modal title="Collect payment" onClose={() => setModal(null)}>
                    <p>
                        Amount due: <strong>{money(link.amount)}</strong>
                    </p>
                    <p className="mono" style={{ wordBreak: "break-all" }}>
                        {url}
                    </p>
                    <div className="actions">
                        <button onClick={() => navigator.clipboard.writeText(url).then(() => toast("Link copied"))}>Copy link</button>
                        <a
                            className="button"
                            target="_blank"
                            rel="noreferrer"
                            href={`https://wa.me/${(doc.party?.phone ?? "").replace(/\D/g, "").replace(/^(\d{10})$/, "91$1")}?text=${encodeURIComponent(`Payment for ${doc.number}: ${url}`)}`}
                        >
                            Send on WhatsApp
                        </a>
                    </div>
                    {link.upi ? (
                        <>
                            <QrImage text={link.upi} />
                            <p className="muted">Customer scans with any UPI app.</p>
                        </>
                    ) : (
                        <p className="muted">Add your UPI ID in Settings, Payments setup to show a QR code.</p>
                    )}
                </Modal>
            )}
        </>
    );
}
