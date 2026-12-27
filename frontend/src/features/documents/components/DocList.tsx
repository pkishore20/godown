"use client";
import Link from "next/link";
import { useState } from "react";
import { docListPath, docSummaryPath } from "@/features/documents/api";
import { Analytics } from "@/shared/components/Analytics";
import { Badge } from "@/shared/components/Badge";
import { Filter } from "@/shared/components/Filter";
import { List } from "@/shared/components/List";
import { PageHead } from "@/shared/components/PageHead";
import { Tag } from "@/shared/components/Tag";
import { DOCS, docPath } from "@/shared/constants/documents";
import { useAll } from "@/shared/hooks/useApi";
import { useSession } from "@/shared/hooks/useSession";
import { filterQuery } from "@/shared/lib/filters";
import { label, money } from "@/shared/lib/format";
import type { Doc } from "@/features/documents/types";
import type { DocType } from "@/shared/types";

export default function DocList({ type }: { type: DocType }) {
    const meta = DOCS[type];
    const { can } = useSession();
    const [filter, setFilter] = useState<Record<string, string>>({});
    const { data: parties } = useAll<{ id: number; name: string }>(`parties?type=${meta.party}`);
    const query = filterQuery(filter);
    const showMoney = meta.module === "sales" || can("costs.view");
    const statuses =
        type === "invoice" || type === "bill"
            ? ["unpaid", "partial", "paid", "cancelled"]
            : ["sent", "confirmed", "partial", "closed", "posted", "pending_approval", "cancelled"];
    return (
        <>
            <PageHead title={meta.title}>
                {can(`${meta.module}.create`) && (
                    <Link className="button primary" href={docPath(type, "new")}>
                        {type === "bill" ? "Add bill" : `New ${meta.one.toLowerCase()}`}
                    </Link>
                )}
            </PageHead>
            <List<Doc>
                path={docListPath(type, query)}
                tools={
                    <Filter
                        groups={[
                            { key: "date", text: "Date", date: true },
                            {
                                key: "party_id",
                                text: meta.party === "customer" ? "Customer" : "Supplier",
                                options: (parties?.data ?? []).map((p) => ({ value: String(p.id), text: p.name })),
                            },
                            { key: "status", text: "Status", options: statuses.map((v) => ({ value: v, text: label(v) })) },
                        ]}
                        value={filter}
                        onApply={setFilter}
                    />
                }
                analytics={
                    can(`${meta.module}.analytics`) && <Analytics
                        path={docSummaryPath(type, query)}
                        cards={
                            type === "invoice" || type === "bill"
                                ? [
                                      { key: "total", title: "Total amount" },
                                      { key: "pending", title: "Pending amount" },
                                      { key: "settled", title: type === "invoice" ? "Received" : "Paid" },
                                  ]
                                : [
                                      { key: "count", title: "Documents", count: true },
                                      { key: "total", title: "Total amount" },
                                      { key: "average", title: "Average amount" },
                                  ]
                        }
                    />
                }
                empty={`No ${meta.title.toLowerCase()} yet.`}
                href={(r) => docPath(type, r.id)}
                columns={[
                    { head: "Number", sort: "number", cell: (r) => <Tag>{r.number}</Tag> },
                    { head: meta.party === "customer" ? "Customer" : "Supplier", sort: "party", cell: (r) => r.party?.name ?? "Walk-in" },
                    showMoney
                        ? { head: "Amount", sort: "total", num: true, cell: (r) => money(r.total) }
                        : { head: "Status", sort: "status", cell: (r) => <Badge value={r.status} /> },
                ]}
            />
        </>
    );
}
