"use client";
import { useState } from "react";
import { useParty } from "@/features/parties/hooks/useParties";
import PaymentForm from "@/features/payments/components/PaymentForm";
import { Badge } from "@/shared/components/Badge";
import { PageHead } from "@/shared/components/PageHead";
import { Stat } from "@/shared/components/Stat";
import { State } from "@/shared/components/State";
import { Table } from "@/shared/components/Table";
import { Tag } from "@/shared/components/Tag";
import { DOCS, docPath } from "@/shared/constants/documents";
import { useSession } from "@/shared/hooks/useSession";
import { day, label, money } from "@/shared/lib/format";
import type { Doc } from "@/features/documents/types";
import type { DocType } from "@/shared/types";

export default function PartyPage({ id }: { id: string }) {
    const { data: p, error } = useParty(id);
    const { can } = useSession();
    const [pay, setPay] = useState(false);
    if (!p) return <State error={error} loading />;
    const sales = p.type === "customer";
    const showMoney = sales || can("costs.view");
    return (
        <>
            <PageHead title={p.name} note={[p.phone, p.gstin, p.address].filter(Boolean).join(" · ")}>
                {can(`${sales ? "sales" : "purchases"}.edit`) && (
                    <button className="primary" onClick={() => setPay(true)}>
                        {sales ? "Receive payment" : "Make payment"}
                    </button>
                )}
            </PageHead>
            <div className="stats">
                {showMoney && (
                    <Stat
                        title={p.due < 0 ? "Advance held" : sales ? "They owe you" : "You owe them"}
                        value={money(Math.abs(p.due))}
                        tone={p.due > 0 ? "bad" : "good"}
                    />
                )}
                <Stat title="Credit limit" value={p.credit_limit ? money(p.credit_limit) : "None"} />
                <Stat title="Credit days" value={p.payment_terms_days} />
            </div>
            <h2>Documents</h2>
            <Table
                rows={p.documents}
                href={(d) => docPath(d.type as DocType, d.id)}
                columns={[
                    { head: "Number", cell: (d) => <Tag>{d.number}</Tag> },
                    { head: "Type", cell: (d) => DOCS[d.type as DocType].one },
                    { head: "Date", cell: (d) => day(d.date) },
                    { head: "Status", cell: (d) => <Badge value={d.status} /> },
                    ...(showMoney ? [{ head: "Amount", num: true, cell: (d: Doc) => money(d.total) }] : []),
                ]}
            />
            {showMoney && (
                <>
                    <h2>Payments</h2>
                    <Table
                        rows={p.payments}
                        columns={[
                            {
                                head: "Number",
                                cell: (x) => (
                                    <a href={`/print/payment/${x.id}`} target="_blank">
                                        <Tag>{x.number}</Tag>
                                    </a>
                                ),
                            },
                            { head: "Date", cell: (x) => day(x.date) },
                            { head: "Method", cell: (x) => label(x.method) },
                            { head: "Status", cell: (x) => <Badge value={x.status} /> },
                            { head: "Amount", num: true, cell: (x) => money(x.amount) },
                        ]}
                    />
                </>
            )}
            {pay && <PaymentForm direction={sales ? "in" : "out"} partyId={p.id} onClose={() => setPay(false)} />}
        </>
    );
}
