"use client";
import Link from "next/link";
import { isValidElement, useState, type ReactNode } from "react";
import { ExportMenu, type FileFormat } from "@/shared/components/ExportMenu";
import { State } from "@/shared/components/State";
import { download } from "@/shared/lib/api";
import { toast } from "@/shared/lib/toast";

export type Column<T> = {
    head: string;
    cell: (row: T) => ReactNode;
    num?: boolean;
    /** A box under the heading that narrows the rows. */
    filter?: ReactNode;
    /** For a server-paged list: the name the API sorts this column by. */
    sort?: string;
};

export type Order = { key: string; dir: "asc" | "desc" } | null;

/** Columns of buttons are neither sorted nor exported. */
const CONTROLS = ["", "Actions", "Activity", "Remove"];

/** The words a cell shows, for sorting and exporting a table the browser holds in full. */
const text = (node: ReactNode): string => {
    if (typeof node === "string" || typeof node === "number") return String(node);
    if (Array.isArray(node)) return node.map(text).join("");
    if (isValidElement<{ children?: ReactNode; value?: ReactNode }>(node)) return text(node.props.children ?? node.props.value);
    return "";
};

/** Amounts by size, dates by day, everything else by alphabet. */
const compare = (a: string, b: string) => {
    const amount = (v: string) => (/^-?[₹\d,.]+%?$/.test(v.trim()) ? Number(v.replace(/[₹,%]/g, "")) : NaN);
    if (!Number.isNaN(amount(a)) && !Number.isNaN(amount(b))) return amount(a) - amount(b);
    const date = (v: string) => (/^\d{1,2} \w{3,4} \d{4}/.test(v) ? Date.parse(v.replace("Sept", "Sep")) : NaN);
    if (!Number.isNaN(date(a)) && !Number.isNaN(date(b))) return date(a) - date(b);
    return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
};

/** A click on a header goes A to Z, then Z to A, then back to how it was. */
const next = (order: Order, key: string): Order => (order?.key !== key ? { key, dir: "asc" } : order.dir === "asc" ? { key, dir: "desc" } : null);

/** Table on wide screens; labelled cards on phones (see .table CSS). */
export function Table<T>({
    rows,
    columns,
    href,
    empty = "Nothing here yet.",
    name,
    order,
    onSort,
}: {
    rows?: T[];
    columns: Column<T>[];
    /** Opens from the first column. */
    href?: (row: T) => string;
    empty?: ReactNode;
    /** Adds a search box and Export for a table held in full. The file takes this name. */
    name?: string;
    /** For a server-paged list, which sorts for itself. */
    order?: Order;
    onSort?: (order: Order) => void;
}) {
    const [q, setQ] = useState("");
    const [own, setOwn] = useState<Order>(null);
    if (!rows) return <State loading />;

    const server = !!onSort;
    const by = server ? (order ?? null) : own;
    const keyOf = (c: Column<T>) => (server ? c.sort : CONTROLS.includes(c.head) ? undefined : c.head);

    let shown = rows;
    if (name && q.trim()) {
        const wanted = q.trim().toLowerCase();
        shown = shown.filter((r) => columns.some((c) => text(c.cell(r)).toLowerCase().includes(wanted)));
    }
    const column = !server && by ? columns.find((c) => c.head === by.key) : undefined;
    if (column) shown = [...shown].sort((a, b) => compare(text(column.cell(a)), text(column.cell(b))) * (by!.dir === "asc" ? 1 : -1));

    const save = (format: FileFormat) => {
        const kept = columns.filter((c) => !CONTROLS.includes(c.head));
        const table = [kept.map((c) => c.head), ...shown.map((r) => kept.map((c) => text(c.cell(r))))];
        const file = name!.toLowerCase().replace(/[^a-z0-9]+/g, "-");
        download("exports", { name: file, format, rows: table }, `${file}.${format}`).catch((e: Error) => toast(e.message));
    };

    return (
        <>
            {name && (
                <div className="toolbar table-tools">
                    <input className="search" type="search" placeholder="Search" aria-label="Search" value={q} onChange={(e) => setQ(e.target.value)} />
                    <ExportMenu onPick={save} />
                </div>
            )}
            {!shown.length && !columns.some((c) => c.filter) ? (
                <div className="empty">{q ? "No matches. Try a shorter search." : empty}</div>
            ) : (
                <div className="table-wrap">
                    <table className="table">
                        <thead>
                            <tr>
                                {columns.map((c) => {
                                    const key = keyOf(c);
                                    const dir = key && by?.key === key ? by.dir : undefined;
                                    return (
                                        <th key={c.head} className={c.num ? "num" : undefined} aria-sort={dir === "asc" ? "ascending" : dir === "desc" ? "descending" : undefined}>
                                            {key ? (
                                                <button type="button" className="sort" title={`Sort by ${c.head}`} onClick={() => (onSort ?? setOwn)(next(by, key))}>
                                                    {c.head}
                                                    <i aria-hidden>{dir === "asc" ? "▲" : dir === "desc" ? "▼" : "↕"}</i>
                                                </button>
                                            ) : (
                                                c.head
                                            )}
                                        </th>
                                    );
                                })}
                            </tr>
                            {columns.some((c) => c.filter) && (
                                <tr className="filters">
                                    {columns.map((c) => (
                                        <th key={c.head}>{c.filter}</th>
                                    ))}
                                </tr>
                            )}
                        </thead>
                        <tbody>
                            {shown.map((r, i) => (
                                <tr key={(r as any).id ?? i}>
                                    {columns.map((c, n) => (
                                        <td key={c.head} data-label={c.head} className={c.num ? "num" : undefined}>
                                            {href && n === 0 ? (
                                                <Link className="open" href={href(r)}>
                                                    {c.cell(r)}
                                                </Link>
                                            ) : (
                                                c.cell(r)
                                            )}
                                        </td>
                                    ))}
                                </tr>
                            ))}
                            {!shown.length && (
                                <tr>
                                    <td colSpan={columns.length}>No rows match.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            )}
        </>
    );
}
