"use client";
import Link from "next/link";
import { ActivityTimeline } from "@/features/parties/components/ActivityModal";
import { PARTIES } from "@/features/parties/api";
import { PARTY } from "@/features/parties/constants";
import { useParty } from "@/features/parties/hooks/useParties";
import { useFormPage } from "@/shared/components/FormPage";
import PaymentForm from "@/features/payments/components/PaymentForm";
import { ExportMenu } from "@/shared/components/ExportMenu";
import { PageHead } from "@/shared/components/PageHead";
import { State } from "@/shared/components/State";
import { useAction } from "@/shared/hooks/useAction";
import { useSession } from "@/shared/hooks/useSession";
import { DOCS, docPath } from "@/shared/constants/documents";
import { STATES } from "@/shared/constants/states";
import { api } from "@/shared/lib/api";
import type { DocType } from "@/shared/types";

export default function PartyPage({ id }: { id: string }) {
    const { data: p, error } = useParty(id);
    const { can } = useSession();
    const [pay, openPay, closePay] = useFormPage<true>();
    const { busy, run } = useAction();
    if (!p) return <State error={error} loading />;
    const sales = p.type === "customer";
    const meta = PARTY[p.type];
    const canEdit = can(`${meta.module}.edit`);
    const canCreate = can(`${meta.module}.create`);
    const stateName = (code: string | null) => STATES.find(([c]) => c === code)?.[1] ?? null;
    const sameAsBilling = !(p.shipping_address || p.shipping_city || p.shipping_state_code || p.shipping_pin_code);
    if (pay) return <PaymentForm direction={sales ? "in" : "out"} partyId={p.id} onClose={closePay} />;
    return (
        <>
            <PageHead title={p.name} note={`${meta.one} details`}>
                {canEdit && (
                    <Link className="button" href={`${meta.base}/${p.id}/edit`}>
                        Edit
                    </Link>
                )}
                <ExportMenu href={(format) => `/api/v1/${PARTIES}?type=${p.type}&q=${encodeURIComponent(p.code)}&format=${format}`} />
                {canCreate &&
                    ((sales ? ["invoice", "sales_order"] : ["bill", "purchase_order"]) as DocType[]).map((type) => (
                        <Link key={type} className="button" href={`${docPath(type, "new")}?party=${p.id}`}>
                            New {DOCS[type].one.toLowerCase()}
                        </Link>
                    ))}
                {canCreate && (
                    <button className="primary" onClick={() => openPay(true)}>
                        {sales ? "Receive payment" : "Make payment"}
                    </button>
                )}
            </PageHead>
            <div className="profile">
                <section className="panel">
                    <header className="profile-head">
                        <span className="avatar" aria-hidden>
                            {p.name.charAt(0)}
                        </span>
                        <strong>{p.name}</strong>
                        <span className={`status ${p.is_active ? "on" : "off"}`}>● {p.is_active ? "Active" : "Inactive"}</span>
                        {canEdit && (
                            <input
                                type="checkbox"
                                role="switch"
                                className="switch"
                                aria-label="Active"
                                checked={p.is_active}
                                disabled={busy}
                                onChange={(e) => void run(() => api(`${PARTIES}/${p.id}`, "PUT", { is_active: e.target.checked }), "Saved")}
                            />
                        )}
                    </header>
                    <Details
                        rows={[
                            [`${meta.one} ID`, p.code],
                            ["Email ID", p.email],
                            ["Phone number", p.phone],
                            ["GSTIN", p.gstin],
                            ["PAN", p.pan_number],
                        ]}
                    />
                    <h3>Bank details</h3>
                    <Details
                        rows={[
                            ["Bank name", p.bank_name],
                            ["Bank branch", p.bank_branch],
                            ["Account number", p.account_number],
                            ["IFSC code", p.ifsc_code],
                        ]}
                    />
                </section>
                <div className="addresses">
                    <section className="panel">
                        <h3>Billing details</h3>
                        <Details
                            rows={[
                                ["Billing name", p.name],
                                ["Billing address", p.address],
                                ["City", p.city],
                                ["State", stateName(p.state_code)],
                                ["PIN code", p.pin_code],
                            ]}
                        />
                    </section>
                    <section className="panel">
                        <h3>Shipping details</h3>
                        {sameAsBilling && <p className="muted">Same as billing</p>}
                        <Details
                            rows={[
                                ["Shipping address", sameAsBilling ? p.address : p.shipping_address],
                                ["City", sameAsBilling ? p.city : p.shipping_city],
                                ["State", stateName(sameAsBilling ? p.state_code : p.shipping_state_code)],
                                ["PIN code", sameAsBilling ? p.pin_code : p.shipping_pin_code],
                            ]}
                        />
                    </section>
                </div>
                {can(`${meta.module}.activity`) && (
                    <section className="panel log">
                        <h3>Activity log</h3>
                        <ActivityTimeline path={`parties/${p.id}/activity`} />
                    </section>
                )}
            </div>
        </>
    );
}

function Details({ rows }: { rows: [string, string | null][] }) {
    return (
        <dl className="facts">
            {rows.map(([term, value]) => (
                <div key={term}>
                    <dt>{term}</dt>
                    <dd>{value || "—"}</dd>
                </div>
            ))}
        </dl>
    );
}
