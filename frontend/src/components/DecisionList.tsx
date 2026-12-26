"use client";
import Link from "next/link";
import { api } from "@/lib/api";
import { money } from "@/lib/format";
import { useSession } from "./session";
import { Badge, useAction } from "./ui";

export default function DecisionList({ items }: { items: any[] }) {
  const { can } = useSession();
  const { run } = useAction();
  if (!items.length) return <p className="muted">Nothing needs a decision right now.</p>;
  return (
    <ul className="plain">
      {items.map((d) => (
        <li key={d.key} style={{ padding: "8px 0", borderBottom: "1px solid var(--line)" }}>
          <Badge value={d.severity} /> <Link href={d.link}><strong>{d.title}</strong></Link>
          <div className="muted">{d.detail}{d.value > 0 && ` · ${money(d.value)}`}</div>
          {can("reports.view") && (
            <div className="actions">
              <button onClick={() => run(() => api("decisions", "POST", { key: d.key, state: "done" }), "Marked done")}>Done</button>
              <button onClick={() => run(() => api("decisions", "POST", { key: d.key, state: "dismissed" }), "Hidden")}>Not now</button>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
