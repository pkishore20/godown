"use client";
import Link from "next/link";
import { api } from "@/lib/api";
import { DOCS, docPath, type DocType } from "@/lib/docs";
import { money } from "@/lib/format";
import { useAction } from "./ui";

export default function Approvals({ rows }: { rows: any[] }) {
  const { busy, run } = useAction();
  if (!rows.length) return <div className="card muted">Nothing is waiting.</div>;
  return (
    <>
      {rows.map((d) => (
        <div className="card" key={d.id}>
          <Link href={docPath(d.type as DocType, d.id)}><strong>{d.number}</strong></Link> · {DOCS[d.type as DocType].one}
          <p>{d.party?.name} · <span className="mono">{money(d.total)}</span></p>
          <div className="actions">
            <button className="primary" disabled={busy} onClick={() => run(() => api(`documents/${d.id}/approve`, "POST"), `${d.number} approved`)}>Approve</button>
            <button disabled={busy} onClick={() => run(() => api(`documents/${d.id}/reject`, "POST"), `${d.number} rejected`)}>Reject</button>
          </div>
        </div>
      ))}
    </>
  );
}
