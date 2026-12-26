"use client";
import Link from "next/link";
import { answerDecision } from "@/features/advisor/api";
import { Badge } from "@/shared/components/Badge";
import { useAction } from "@/shared/hooks/useAction";
import { useSession } from "@/shared/hooks/useSession";
import { money } from "@/shared/lib/format";
import type { Decision } from "@/features/advisor/types";

export default function DecisionList({ items }: { items: Decision[] }) {
    const { can } = useSession();
    const { run } = useAction();
    if (!items.length) return <p className="muted">Nothing needs a decision right now.</p>;
    return (
        <ul className="plain">
            {items.map((d) => (
                <li key={d.key} style={{ padding: "8px 0", borderBottom: "1px solid var(--line)" }}>
                    <Badge value={d.severity} />{" "}
                    <Link href={d.link}>
                        <strong>{d.title}</strong>
                    </Link>
                    <div className="muted">
                        {d.detail}
                        {d.value > 0 && ` · ${money(d.value)}`}
                    </div>
                    {can("reports.view") && (
                        <div className="actions">
                            <button onClick={() => run(() => answerDecision(d.key, "done"), "Marked done")}>Done</button>
                            <button onClick={() => run(() => answerDecision(d.key, "dismissed"), "Hidden")}>Not now</button>
                        </div>
                    )}
                </li>
            ))}
        </ul>
    );
}
