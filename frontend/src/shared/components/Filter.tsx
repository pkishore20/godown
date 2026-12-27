"use client";
import { useState } from "react";
import { Icon } from "@/shared/components/Icon";
import { RANGES } from "@/shared/lib/ranges";

/** A "date" group offers the named periods plus a custom one, kept in value as date, from and to. */
export type FilterGroup = { key: string; text: string; options?: { value: string; text: string }[]; date?: boolean };

const DATES = [...RANGES, { value: "custom", text: "Custom date" }];

/** Filter button with a panel: what to filter by on the left, its choices on the right. One choice per group. */
export function Filter({
    groups,
    value,
    onApply,
}: {
    groups: FilterGroup[];
    value: Record<string, string>;
    onApply: (value: Record<string, string>) => void;
}) {
    const [open, setOpen] = useState(false);
    const [draft, setDraft] = useState(value);
    const [key, setKey] = useState(groups[0].key);
    const group = groups.find((g) => g.key === key) ?? groups[0];
    const count = groups.filter((g) => value[g.key]).length;
    const show = () => {
        setDraft(value);
        setOpen(!open);
    };
    const apply = (next: Record<string, string>) => {
        onApply(next);
        setOpen(false);
    };
    return (
        <div className="filter" onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
            <button aria-expanded={open} aria-label="Filter" onClick={show}>
                <Icon d="M3 5h18l-7 8v6l-4 2v-8z" />
                <span>Filter</span>
                {count > 0 && ` (${count})`}
            </button>
            {open && (
                <div className="filter-panel" role="dialog" aria-label="Filter">
                    <header>
                        Filter
                        <button aria-label="Close" onClick={() => setOpen(false)}>
                            ✕
                        </button>
                    </header>
                    <div className="filter-body">
                        <div>
                            {groups.map((g) => (
                                <button key={g.key} className={g === group ? "on" : undefined} onClick={() => setKey(g.key)}>
                                    {g.text} <span aria-hidden>›</span>
                                </button>
                            ))}
                        </div>
                        <div>
                            {(group.date ? DATES : (group.options ?? [])).map((o) => (
                                <label key={o.value}>
                                    <input
                                        type="checkbox"
                                        checked={draft[group.key] === o.value}
                                        onChange={(e) => setDraft({ ...draft, [group.key]: e.target.checked ? o.value : "" })}
                                    />
                                    {o.text}
                                </label>
                            ))}
                            {group.date && draft[group.key] === "custom" && (
                                <div className="date-range">
                                    {(["from", "to"] as const).map((end) => (
                                        <label key={end} className="field">
                                            <span>{end === "from" ? "Start date" : "End date"}</span>
                                            <input
                                                type="date"
                                                min={end === "to" ? draft.from : undefined}
                                                value={draft[end] ?? ""}
                                                onChange={(e) => setDraft({ ...draft, [end]: e.target.value })}
                                            />
                                        </label>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                    <footer>
                        <button onClick={() => apply({})}>Clear</button>
                        <button className="primary" onClick={() => apply(draft)}>
                            Apply
                        </button>
                    </footer>
                </div>
            )}
        </div>
    );
}
