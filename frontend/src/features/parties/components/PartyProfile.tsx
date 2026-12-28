"use client";
import { ActivityTimeline } from "@/features/parties/components/ActivityModal";
import { PARTIES } from "@/features/parties/api";
import { PARTY } from "@/features/parties/constants";
import type { PartyDetail } from "@/features/parties/types";
import { useAction } from "@/shared/hooks/useAction";
import { useSession } from "@/shared/hooks/useSession";
import { STATES } from "@/shared/constants/states";
import { api } from "@/shared/lib/api";

/** Everything known about one customer or vendor: the body of the contact's page, also shown in a popup. */
export default function PartyProfile({ p, editable = false, log = true }: { p: PartyDetail; editable?: boolean; log?: boolean }) {
    const { can } = useSession();
    const { busy, run } = useAction();
    const meta = PARTY[p.type];
    const stateName = (code: string | null) => STATES.find(([c]) => c === code)?.[1] ?? null;
    const sameAsBilling = !(p.shipping_address || p.shipping_city || p.shipping_state_code || p.shipping_pin_code);
    return (
        <div className="profile">
            <section className="panel">
                <header className="profile-head">
                    <span className="avatar" aria-hidden>
                        {p.name.charAt(0)}
                    </span>
                    <strong>{p.name}</strong>
                    <span className={`status ${p.is_active ? "on" : "off"}`}>● {p.is_active ? "Active" : "Inactive"}</span>
                    {editable && (
                        <input
                            type="checkbox"
                            role="switch"
                            className="switch"
                            aria-label="Active"
                            checked={p.is_active}
                            disabled={busy}
                            onChange={(e) =>
                                void run(
                                    () =>
                                        api(`${PARTIES}/${p.id}`, "PUT", {
                                            is_active: e.target.checked,
                                        }),
                                    "Saved",
                                )
                            }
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
            {log && can(`${meta.module}.activity`) && (
                <section className="panel log">
                    <h3>Activity log</h3>
                    <ActivityTimeline path={`parties/${p.id}/activity`} />
                </section>
            )}
        </div>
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
