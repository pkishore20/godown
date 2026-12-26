"use client";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { State } from "@/shared/components/State";

export type Column<T> = { head: string; cell: (row: T) => ReactNode; num?: boolean };

/** Table on wide screens; labelled cards on phones (see .table CSS). */
export function Table<T>({
    rows,
    columns,
    href,
    empty = "Nothing here yet.",
}: {
    rows?: T[];
    columns: Column<T>[];
    href?: (row: T) => string;
    empty?: ReactNode;
}) {
    const router = useRouter();
    if (!rows) return <State loading />;
    if (!rows.length) return <div className="empty">{empty}</div>;
    return (
        <div className="table-wrap">
            <table className="table">
                <thead>
                    <tr>
                        {columns.map((c) => (
                            <th key={c.head} className={c.num ? "num" : undefined}>
                                {c.head}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {rows.map((r, i) => (
                        <tr
                            key={(r as any).id ?? i}
                            className={href ? "link" : undefined}
                            tabIndex={href ? 0 : undefined}
                            onClick={href ? () => router.push(href(r)) : undefined}
                            onKeyDown={href ? (e) => e.key === "Enter" && router.push(href(r)) : undefined}
                        >
                            {columns.map((c) => (
                                <td key={c.head} data-label={c.head} className={c.num ? "num" : undefined}>
                                    {c.cell(r)}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
