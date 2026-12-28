"use client";
import { useParams, usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import { Letterhead } from "@/shared/components/Letterhead";
import { PaperSwitch } from "@/shared/components/PrintMenu";
import { State } from "@/shared/components/State";
import { usePrintData } from "@/shared/hooks/usePrintData";
import { day, label, money } from "@/shared/lib/format";
import { autoPrint, printAs } from "@/shared/lib/print";
import { rupeesInWords } from "@/shared/lib/words";
import type { PaymentDetail } from "@/features/payments/types";

function Receipt() {
    const router = useRouter();
    const path = usePathname();
    const roll = useSearchParams().get("size") === "roll";
    const { company, data: p, error } = usePrintData<PaymentDetail>(`payments/${useParams<{ id: string }>().id}`);
    const ready = !!p && !!company;
    useEffect(() => autoPrint(roll ? "roll" : "a4", ready), [ready, roll]);
    const auto = useSearchParams().get("auto") === "1";
    if (!p || !company) return <State error={error} loading />;
    const received = p.direction === "in";
    return (
        <main>
            <div className="print-bar" style={auto ? { display: "none" } : undefined}>
                <PaperSwitch size={roll ? "roll" : "a4"} onChange={(size) => router.replace(`${path}?size=${size}`)} />
                <button className="primary" onClick={() => printAs(roll ? "roll" : "a4")}>
                    Print or save as PDF
                </button>
            </div>
            {roll ? (
                <div className="paper roll">
                    <div style={{ textAlign: "center" }}>
                        <h1 style={{ fontSize: "inherit" }}>{company.name}</h1>
                        {company.address}
                        <br />
                        {company.gstin && `GSTIN ${company.gstin}`}
                    </div>
                    <p style={{ textAlign: "center" }}>
                        <strong>{received ? "Payment receipt" : "Payment voucher"}</strong>
                        <br />
                        {p.number} · {day(p.date)}
                    </p>
                    {p.status === "cancelled" && (
                        <p className="bad" style={{ textAlign: "center" }}>
                            CANCELLED
                        </p>
                    )}
                    <p>
                        {received ? "Received from" : "Paid to"} <strong>{p.party?.name ?? "Walk-in customer"}</strong>
                    </p>
                    <h2 style={{ textAlign: "center" }}>{money(p.amount)}</h2>
                    <p>{rupeesInWords(p.amount)}</p>
                    <p>
                        By {label(p.method)}
                        {p.reference && `, ref ${p.reference}`}
                    </p>
                    {p.allocations.length > 0 && (
                        <table>
                            <tbody>
                                {p.allocations.map((a) => (
                                    <tr key={a.id}>
                                        <td>{a.document.number}</td>
                                        <td className="num">{money(a.amount)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                    <p style={{ textAlign: "center" }}>Thank you</p>
                </div>
            ) : (
                <div className="paper a4">
                    <Letterhead company={company} title={received ? "Payment receipt" : "Payment voucher"} number={p.number} date={day(p.date)} />
                    {p.status === "cancelled" && <h2 className="bad">CANCELLED</h2>}
                    <p>
                        {received ? "Received from" : "Paid to"} <strong>{p.party?.name ?? "Walk-in customer"}</strong>
                    </p>
                    <h2>{money(p.amount)}</h2>
                    <p>{rupeesInWords(p.amount)}</p>
                    <p>
                        By {label(p.method)}
                        {p.reference && `, reference ${p.reference}`}
                    </p>
                    <table>
                        <thead>
                            <tr>
                                <th>Against</th>
                                <th className="num">Amount</th>
                            </tr>
                        </thead>
                        <tbody>
                            {p.allocations.map((a) => (
                                <tr key={a.id}>
                                    <td>{a.document.number}</td>
                                    <td className="num">{money(a.amount)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    <p style={{ marginTop: 48, textAlign: "right" }}>For {company.name}</p>
                </div>
            )}
        </main>
    );
}

export default function PrintReceiptScreen() {
    return (
        <Suspense>
            <Receipt />
        </Suspense>
    );
}
