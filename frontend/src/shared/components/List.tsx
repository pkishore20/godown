"use client";
import { useEffect, useState, type ReactNode } from "react";
import { ExportMenu } from "@/shared/components/ExportMenu";
import { State } from "@/shared/components/State";
import { Table, type Column, type Order } from "@/shared/components/Table";
import { InToolbar } from "@/shared/components/Toolbar";
import { useApi } from "@/shared/hooks/useApi";
import type { Page } from "@/shared/types";

/** Up to five page numbers around the current one. */
const pages = (current: number, last: number) => {
    const start = Math.max(1, Math.min(current - 2, last - 4));
    return Array.from({ length: Math.min(5, last) }, (_, i) => start + i);
};

/** Server-paginated list with search, column sorting and export. Newest entries come first. */
export function List<T>({
    path,
    columns,
    href,
    empty,
    tools,
    analytics,
    keepOrder,
}: {
    path: string;
    columns: Column<T>[];
    href?: (row: T) => string;
    empty?: ReactNode;
    /** Controls shown beside the search box, such as a filter. */
    tools?: ReactNode;
    analytics?: ReactNode;
    /** Start in the API's own order instead of newest first. */
    keepOrder?: boolean;
}) {
    const [q, setQ] = useState("");
    const [page, setPage] = useState(1);
    // A link may arrive already searched, as ?q=. Read after mounting so the server render still matches.
    useEffect(() => {
        const wanted = new URLSearchParams(window.location.search).get("q");
        if (wanted) setQ(wanted);
    }, []);
    const [order, setOrder] = useState<Order>(null);
    const [size, setSize] = useState(10);
    const [seen, setSeen] = useState(path);
    // A new filter starts again from the first page.
    if (seen !== path) {
        setSeen(path);
        setPage(1);
    }
    const sep = path.includes("?") ? "&" : "?";
    const sorting = order ? `&sort=${order.key}&dir=${order.dir}` : keepOrder ? "" : "&sort=new";
    const asked = `${path}${sep}q=${encodeURIComponent(q)}${sorting}`;
    const { data, error } = useApi<Page<T>>(`${asked}&page=${page}&per_page=${size}`, { keepPreviousData: true });
    return (
        <>
            <InToolbar>
                <div className="toolbar">
                    <input
                        className="search"
                        type="search"
                        placeholder="Search"
                        aria-label="Search"
                        value={q}
                        onChange={(e) => {
                            setQ(e.target.value);
                            setPage(1);
                        }}
                    />
                    {tools}
                    <ExportMenu href={(format) => `/api/v1/${asked}&format=${format}`} />
                </div>
            </InToolbar>
            {analytics}
            {error ? (
                <State error={error} />
            ) : (
                <Table
                    rows={data?.data}
                    columns={columns}
                    href={href}
                    empty={q ? "No matches. Try a shorter search." : empty}
                    order={order}
                    onSort={(o) => {
                        setOrder(o);
                        setPage(1);
                    }}
                />
            )}
            {data && data.data.length > 0 && (
                <div className="pager">
                    <label>
                        <select
                            value={size}
                            onChange={(e) => {
                                setSize(Number(e.target.value));
                                setPage(1);
                            }}
                        >
                            {[10, 25, 50, 75, 100].map((n) => (
                                <option key={n}>{n}</option>
                            ))}
                        </select>
                        Results per page
                    </label>
                    <button disabled={page <= 1} onClick={() => setPage(page - 1)}>
                        ‹ Prev
                    </button>
                    {pages(data.current_page, data.last_page).map((n) => (
                        <button key={n} className={n === data.current_page ? "page" : undefined} aria-current={n === data.current_page ? "page" : undefined} onClick={() => setPage(n)}>
                            {n}
                        </button>
                    ))}
                    <button disabled={page >= data.last_page} onClick={() => setPage(page + 1)}>
                        Next ›
                    </button>
                </div>
            )}
        </>
    );
}
