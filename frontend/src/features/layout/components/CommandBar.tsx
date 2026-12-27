"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { NEW_KEYS } from "@/features/layout/constants";
import { useSearch } from "@/features/layout/hooks/useSearch";
import { docPath } from "@/shared/constants/documents";
import { MODULES } from "@/shared/constants/navigation";
import { money } from "@/shared/lib/format";
import type { DocType } from "@/shared/types";

export default function CommandBar({ onClose, can }: { onClose: () => void; can: (p: string) => boolean }) {
    const router = useRouter();
    const [q, setQ] = useState("");
    const [at, setAt] = useState(0);
    const { data } = useSearch(q);
    const term = q.toLowerCase();
    const pages = [
        ...Object.values(NEW_KEYS).map(([href, text]) => ({ href, text, hint: "Create" })),
        ...MODULES.filter((m) => !m.perm || can(m.perm)).flatMap((m) => m.links.filter((l) => !l.perm || can(l.perm)).map((l) => ({ href: l.href, text: l.text, hint: m.text }))),
    ]
        .filter((p) => !term || `${p.hint} ${p.text}`.toLowerCase().includes(term))
        .slice(0, term ? 6 : 10);
    const found =
        term.length >= 2 && data
            ? [
                  ...data.items.map((i) => ({ href: `/items/${i.id}`, text: i.name, hint: i.sku })),
                  ...data.parties.map((p) => ({
                      href: `/${p.type === "customer" ? "directory/customers" : "directory/vendors"}/${p.id}`,
                      text: p.name,
                      hint: p.type,
                  })),
                  ...data.documents.map((d) => ({
                      href: docPath(d.type as DocType, d.id),
                      text: d.number,
                      hint: d.total === undefined ? "" : money(d.total),
                  })),
              ]
            : [];
    const all = [...found, ...pages];
    const go = (href: string) => {
        onClose();
        router.push(href);
    };
    return (
        <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
            <div className="modal command" role="dialog" aria-label="Command bar">
                <input
                    autoFocus
                    placeholder="Search"
                    value={q}
                    onChange={(e) => {
                        setQ(e.target.value);
                        setAt(0);
                    }}
                    onKeyDown={(e) => {
                        if (e.key === "ArrowDown") {
                            e.preventDefault();
                            setAt(Math.min(at + 1, all.length - 1));
                        }
                        if (e.key === "ArrowUp") {
                            e.preventDefault();
                            setAt(Math.max(at - 1, 0));
                        }
                        if (e.key === "Enter" && all[at]) go(all[at].href);
                        if (e.key === "Escape") onClose();
                    }}
                />
                <ul>
                    {all.map((r, i) => (
                        <li key={r.href + i}>
                            <button className={i === at ? "on" : undefined} onClick={() => go(r.href)}>
                                <span>{r.text}</span>
                                <small>{r.hint}</small>
                            </button>
                        </li>
                    ))}
                    {!all.length && <li className="empty">No matches.</li>}
                </ul>
            </div>
        </div>
    );
}
