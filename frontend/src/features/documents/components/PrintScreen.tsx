"use client";
import { useParams, usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import { Letterhead } from "@/shared/components/Letterhead";
import { PaperSwitch } from "@/shared/components/PrintMenu";
import { State } from "@/shared/components/State";
import { DOCS } from "@/shared/constants/documents";
import { usePrintData } from "@/shared/hooks/usePrintData";
import { day, money, qty } from "@/shared/lib/format";
import { autoPrint, printAs } from "@/shared/lib/print";
import { rupeesInWords } from "@/shared/lib/words";
import type { DocDetail } from "@/features/documents/types";
import type { DocType } from "@/shared/types";
import { fullAddress } from "@/shared/lib/address";

function Print() {
    const { id } = useParams<{ id: string }>();
    const router = useRouter();
    const path = usePathname();
    const roll = useSearchParams().get("size") === "roll";
    const { company, data: d, error } = usePrintData<DocDetail>(`documents/${id}`);
    const ready = !!d && !!company;
    useEffect(() => autoPrint(roll ? "roll" : "a4", ready), [ready, roll]);
    const auto = useSearchParams().get("auto") === "1";
    if (!d || !company) return <State error={error} loading />;
    const meta = DOCS[d.type as DocType];
    // The server leaves money off purchase papers for roles that may not see costs.
    const priced = d.type !== "delivery_challan" && d.total !== undefined;
    return (
        <main>
            <div className="print-bar" style={auto ? { display: "none" } : undefined}>
                <PaperSwitch size={roll ? "roll" : "a4"} onChange={(size) => router.replace(`${path}?size=${size}`)} />
                <button className="primary" onClick={() => printAs(roll ? "roll" : "a4")}>
                    Print or save as PDF
                </button>
            </div>
            {d.status === "cancelled" && (
                <h2 className="bad" style={{ textAlign: "center" }}>
                    CANCELLED
                </h2>
            )}
            {roll ? (
                <div className="paper roll">
                    <div style={{ textAlign: "center" }}>
                        <h1 style={{ fontSize: "inherit" }}>{company.name}</h1>
                        {company.address}
                        <br />
                        {company.gstin && `GSTIN ${company.gstin}`}
                    </div>
                    <p>
                        {d.number}
                        <br />
                        {day(d.date)} · {d.party?.name ?? "Walk-in"}
                    </p>
                    <table>
                        <tbody>
                            {d.lines.map((l) => (
                                <tr key={l.id}>
                                    <td>
                                        {l.description}
                                        <br />
                                        {qty(l.qty)} {l.item && l.unit} × {money(l.price)}
                                    </td>
                                    <td className="num">{money(l.total)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    <table>
                        <tbody>
                            <tr>
                                <td>Taxable</td>
                                <td className="num">{money(d.taxable)}</td>
                            </tr>
                            <tr>
                                <td>GST</td>
                                <td className="num">{money(d.cgst + d.sgst + d.igst)}</td>
                            </tr>
                            <tr>
                                <td>
                                    <strong>Total</strong>
                                </td>
                                <td className="num">
                                    <strong>{money(d.total)}</strong>
                                </td>
                            </tr>
                        </tbody>
                    </table>
                    <p style={{ textAlign: "center" }}>Thank you</p>
                </div>
            ) : (
                <div className="paper a4">
                    <Letterhead company={company} title={meta.print} number={d.number} date={day(d.date)} />
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 16 }}>
                        <div>
                            <small>{meta.party === "customer" ? "Bill to" : "Supplier"}</small>
                            <br />
                            <strong>{d.party?.name ?? "Walk-in customer"}</strong>
                            <br />
                            {d.party && fullAddress(d.party.address, d.party.city, d.party.state_code, d.party.pin_code)}
                            <br />
                            {d.party?.gstin && `GSTIN ${d.party.gstin}`}
                        </div>
                        {meta.party === "customer" && d.party?.shipping_address && (
                            <div>
                                <small>Ship to</small>
                                <br />
                                {fullAddress(d.party.shipping_address, d.party.shipping_city, d.party.shipping_state_code, d.party.shipping_pin_code)}
                            </div>
                        )}
                        <div style={{ textAlign: "right" }}>
                            Place of supply: {d.place_of_supply}
                            <br />
                            {d.due_date && `Due ${day(d.due_date)}`}
                            <br />
                            {d.party_ref && `Ref ${d.party_ref}`}
                        </div>
                    </div>
                    <table>
                        <thead>
                            <tr>
                                <th>#</th>
                                <th>Item</th>
                                <th>HSN</th>
                                <th className="num">Qty</th>
                                {priced && (
                                    <>
                                        <th className="num">Rate</th>
                                        <th className="num">Discount (₹)</th>
                                        <th className="num">Taxable</th>
                                        <th className="num">GST %</th>
                                        <th className="num">Amount</th>
                                    </>
                                )}
                            </tr>
                        </thead>
                        <tbody>
                            {d.lines.map((l, i) => (
                                <tr key={l.id}>
                                    <td>{i + 1}</td>
                                    <td>
                                        {l.description}
                                        {l.batch && ` (batch ${l.batch.batch_no})`}
                                    </td>
                                    <td>{l.item?.hsn}</td>
                                    <td className="num">
                                        {qty(l.qty)} {l.item && l.unit}
                                    </td>
                                    {priced && (
                                        <>
                                            <td className="num">{money(l.price)}</td>
                                            <td className="num">{money(l.qty * l.price - l.taxable)}</td>
                                            <td className="num">{money(l.taxable)}</td>
                                            <td className="num">{qty(l.tax_rate)}</td>
                                            <td className="num">{money(l.total)}</td>
                                        </>
                                    )}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    {priced && (
                        <>
                            <table style={{ width: "45%", marginLeft: "auto" }}>
                                <tbody>
                                    <tr>
                                        <td>Taxable value</td>
                                        <td className="num">{money(d.taxable)}</td>
                                    </tr>
                                    {d.igst > 0 ? (
                                        <tr>
                                            <td>IGST</td>
                                            <td className="num">{money(d.igst)}</td>
                                        </tr>
                                    ) : (
                                        <>
                                            <tr>
                                                <td>CGST</td>
                                                <td className="num">{money(d.cgst)}</td>
                                            </tr>
                                            <tr>
                                                <td>SGST</td>
                                                <td className="num">{money(d.sgst)}</td>
                                            </tr>
                                        </>
                                    )}
                                    {d.shipping > 0 && (
                                        <tr>
                                            <td>Shipping charges</td>
                                            <td className="num">{money(d.shipping)}</td>
                                        </tr>
                                    )}
                                    {d.round_off !== 0 && (
                                        <tr>
                                            <td>Round off</td>
                                            <td className="num">{money(d.round_off)}</td>
                                        </tr>
                                    )}
                                    <tr>
                                        <td>
                                            <strong>Total</strong>
                                        </td>
                                        <td className="num">
                                            <strong>{money(d.total)}</strong>
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                            <p>
                                <strong>{rupeesInWords(d.total)}</strong>
                            </p>
                        </>
                    )}
                    {d.notes && <p>{d.notes}</p>}
                    {d.type === "invoice" && (
                        <p>
                            <small>{company.settings.invoice_terms}</small>
                        </p>
                    )}
                    <div style={{ display: "flex", justifyContent: "space-between", marginTop: 48 }}>
                        <span>Received by</span>
                        <span>For {company.name}</span>
                    </div>
                </div>
            )}
        </main>
    );
}

export default function PrintScreen() {
    return (
        <Suspense>
            <Print />
        </Suspense>
    );
}
