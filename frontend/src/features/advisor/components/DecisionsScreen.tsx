"use client";
import Link from "next/link";
import { useState } from "react";
import { answerDecision } from "@/features/advisor/api";
import { useDecisions } from "@/features/advisor/hooks/useAdvisor";
import { PageHead } from "@/shared/components/PageHead";
import { State } from "@/shared/components/State";
import { useAction } from "@/shared/hooks/useAction";
import { useSession } from "@/shared/hooks/useSession";
import { label, money } from "@/shared/lib/format";

const KINDS: Record<string, string> = { collect: "Collect", reorder: "Reorder", price: "Price", expiry: "Expiry", dead_stock: "Not moving" };

export default function DecisionsScreen() {
    const { data, error } = useDecisions();
    const { can } = useSession();
    const { busy, run } = useAction();
    const [kind, setKind] = useState("");

    const found = Object.keys(KINDS).filter((k) => data?.some((d) => d.kind === k));
    // Answering the last card of a kind takes its tab away, so fall back to all.
    const on = found.includes(kind) ? kind : "";
    const shown = (data ?? []).filter((d) => !on || d.kind === on);

    return (
        <>
            <PageHead title="Decisions" />
            {!data ? (
                <State error={error} loading />
            ) : !data.length ? (
                <p className="card muted">No data</p>
            ) : (
                <>
                    <div className="kind-tabs" role="group" aria-label="Kind of decision">
                        {["", ...found].map((k) => (
                            <button key={k} className={k === on ? "on" : undefined} aria-pressed={k === on} onClick={() => setKind(k)}>
                                {k ? KINDS[k] : "All"} <b>{k ? data.filter((d) => d.kind === k).length : data.length}</b>
                            </button>
                        ))}
                    </div>
                    <div className="decisions">
                        {shown.map((d) => (
                            <article key={d.key} className={`decision ${d.severity}`}>
                                <header>
                                    <span>{label(d.severity)}</span>
                                    <small className="muted">{KINDS[d.kind]}</small>
                                </header>
                                <Link href={d.link}>{d.title}</Link>
                                <p className="muted">{d.detail}</p>
                                {d.value > 0 && <strong>{money(d.value)}</strong>}
                                {can("reports.view") && (
                                    <footer>
                                        <button className="primary" disabled={busy} onClick={() => run(() => answerDecision(d.key, "done"), "Marked done")}>
                                            Done
                                        </button>
                                        <button disabled={busy} onClick={() => run(() => answerDecision(d.key, "dismissed"), "Hidden")}>
                                            Not now
                                        </button>
                                    </footer>
                                )}
                            </article>
                        ))}
                    </div>
                </>
            )}
        </>
    );
}
