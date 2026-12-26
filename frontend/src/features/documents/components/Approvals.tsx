"use client";
import Link from "next/link";
import { approveDoc, rejectDoc } from "@/features/documents/api";
import { DOCS, docPath } from "@/shared/constants/documents";
import { useAction } from "@/shared/hooks/useAction";
import { money } from "@/shared/lib/format";
import type { Doc } from "@/features/documents/types";
import type { DocType } from "@/shared/types";

export default function Approvals({ rows }: { rows: Doc[] }) {
    const { busy, run } = useAction();
    if (!rows.length) return <div className="card muted">Nothing is waiting.</div>;
    return (
        <>
            {rows.map((d) => (
                <div className="card" key={d.id}>
                    <Link href={docPath(d.type as DocType, d.id)}>
                        <strong>{d.number}</strong>
                    </Link>{" "}
                    · {DOCS[d.type as DocType].one}
                    <p>
                        {d.party?.name} · <span className="mono">{money(d.total)}</span>
                    </p>
                    <div className="actions">
                        <button className="primary" disabled={busy} onClick={() => run(() => approveDoc(d.id), `${d.number} approved`)}>
                            Approve
                        </button>
                        <button disabled={busy} onClick={() => run(() => rejectDoc(d.id), `${d.number} rejected`)}>
                            Reject
                        </button>
                    </div>
                </div>
            ))}
        </>
    );
}
