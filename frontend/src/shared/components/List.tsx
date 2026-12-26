"use client";
import { useState, type ReactNode } from "react";
import { State } from "@/shared/components/State";
import { Table, type Column } from "@/shared/components/Table";
import { useApi } from "@/shared/hooks/useApi";
import type { Page } from "@/shared/types";

/** Server-paginated, searchable list. */
export function List<T>({
    path,
    columns,
    href,
    search,
    empty,
}: {
    path: string;
    columns: Column<T>[];
    href?: (row: T) => string;
    search?: string;
    empty?: ReactNode;
}) {
    const [q, setQ] = useState("");
    const [page, setPage] = useState(1);
    const sep = path.includes("?") ? "&" : "?";
    const { data, error } = useApi<Page<T>>(`${path}${sep}page=${page}&q=${encodeURIComponent(q)}`, { keepPreviousData: true });
    return (
        <>
            {search && (
                <input
                    className="search"
                    type="search"
                    placeholder={search}
                    aria-label={search}
                    value={q}
                    onChange={(e) => {
                        setQ(e.target.value);
                        setPage(1);
                    }}
                />
            )}
            {error ? (
                <State error={error} />
            ) : (
                <Table rows={data?.data} columns={columns} href={href} empty={q ? "No matches. Try a shorter search." : empty} />
            )}
            {data && data.last_page > 1 && (
                <div className="pager">
                    <button disabled={page <= 1} onClick={() => setPage(page - 1)}>
                        Previous
                    </button>
                    <span className="muted">
                        Page {data.current_page} of {data.last_page}
                    </span>
                    <button disabled={page >= data.last_page} onClick={() => setPage(page + 1)}>
                        Next
                    </button>
                </div>
            )}
        </>
    );
}
