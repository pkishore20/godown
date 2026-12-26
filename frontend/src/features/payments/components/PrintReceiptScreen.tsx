"use client";
import { useParams } from "next/navigation";
import { Letterhead } from "@/shared/components/Letterhead";
import { State } from "@/shared/components/State";
import { usePrintData } from "@/shared/hooks/usePrintData";
import { day, label, money } from "@/shared/lib/format";
import { rupeesInWords } from "@/shared/lib/words";
import type { PaymentDetail } from "@/features/payments/types";

export default function PrintReceiptScreen() {
    const { company, data: p, error } = usePrintData<PaymentDetail>(`payments/${useParams<{ id: string }>().id}`);
    if (!p || !company) return <State error={error} loading />;
    const received = p.direction === "in";
    return (
        <main>
            <div className="print-bar">
                <button className="primary" onClick={() => window.print()}>
                    Print or save as PDF
                </button>
            </div>
            <div className="paper a5">
                <Letterhead
                    company={company}
                    title={received ? "Payment receipt" : "Payment voucher"}
                    number={p.number}
                    date={day(p.date)}
                />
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
        </main>
    );
}
