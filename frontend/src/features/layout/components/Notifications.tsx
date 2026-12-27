"use client";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/shared/components/Icon";
import { useApi } from "@/shared/hooks/useApi";
import { api } from "@/shared/lib/api";
import { day } from "@/shared/lib/format";
import { toast } from "@/shared/lib/toast";

type Notice = { key: string; title: string; at: string | null; link: string };

/** The bell: the first five notices. Opening one deletes it; "Select all" covers the ones not listed too. */
export function Notifications() {
    const router = useRouter();
    const path = usePathname();
    const { data, mutate } = useApi<{ rows: Notice[] }>("notifications", { refreshInterval: 60000 });
    const [open, setOpen] = useState(false);
    const [picked, setPicked] = useState<string[]>([]);
    const box = useRef<HTMLDivElement>(null);

    useEffect(() => setOpen(false), [path]);
    useEffect(() => {
        if (!open) return setPicked([]);
        const outside = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
        const escape = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
        document.addEventListener("mousedown", outside);
        document.addEventListener("keydown", escape);
        return () => {
            document.removeEventListener("mousedown", outside);
            document.removeEventListener("keydown", escape);
        };
    }, [open]);

    const rows = data?.rows ?? [];
    const chosen = picked.filter((k) => rows.some((r) => r.key === k));
    const all = rows.length > 0 && chosen.length === rows.length;

    const remove = async (keys: string[]) => {
        setPicked([]);
        // Taken off the screen at once; the refetch afterwards is the truth.
        mutate({ rows: rows.filter((r) => !keys.includes(r.key)) }, { revalidate: false });
        try {
            await api("notifications/dismiss", "POST", { keys: keys.slice(0, 1000) });
        } catch (e) {
            toast((e as Error).message, true);
        }
        mutate();
    };

    return (
        <div className="notices" ref={box}>
            <button className="round" aria-label={`Notifications (${rows.length})`} aria-expanded={open} onClick={() => setOpen(!open)}>
                <Icon d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4zM10 21h4" />
                {rows.length > 0 && <b>{rows.length > 99 ? "99+" : rows.length}</b>}
            </button>
            {open && (
                <section className="notice-panel" aria-label="Notifications">
                    <h2>Notifications</h2>
                    {!rows.length ? (
                        <p className="muted">No data</p>
                    ) : (
                        <>
                            <div className="notice-tools">
                                <label>
                                    <input type="checkbox" checked={all} onChange={(e) => setPicked(e.target.checked ? rows.map((r) => r.key) : [])} />
                                    Select all ({rows.length})
                                </label>
                                <button disabled={!chosen.length} onClick={() => remove(chosen)}>
                                    Delete
                                </button>
                            </div>
                            <ul>
                                {rows.slice(0, 5).map((n) => (
                                    <li key={n.key}>
                                        <input
                                            type="checkbox"
                                            aria-label={`Select: ${n.title}`}
                                            checked={chosen.includes(n.key)}
                                            onChange={(e) => setPicked(e.target.checked ? [...chosen, n.key] : chosen.filter((k) => k !== n.key))}
                                        />
                                        <button
                                            onClick={() => {
                                                setOpen(false);
                                                remove([n.key]);
                                                router.push(n.link);
                                            }}
                                        >
                                            {n.title}
                                            {n.at && <small className="muted">{day(n.at)}</small>}
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        </>
                    )}
                </section>
            )}
        </div>
    );
}
