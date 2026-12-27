"use client";
import Link from "next/link";
import { useState } from "react";
import { useBillMatch, useDocs } from "@/features/documents/hooks/useDocuments";
import { PageHead } from "@/shared/components/PageHead";
import { Table } from "@/shared/components/Table";
import { money, qty } from "@/shared/lib/format";

export default function MatchingScreen() {
    const { data: bills } = useDocs("bill");
    const [id, setId] = useState("");
    const { data: rows } = useBillMatch(id);
    return (
        <>
            <PageHead title="Bill matching" note="Compare what was billed with what you ordered and received." />
            <select className="search" aria-label="Bill" value={id} onChange={(e) => setId(e.target.value)}>
                <option value="">Choose a bill…</option>
                {bills?.data.map((b) => (
                    <option key={b.id} value={b.id}>
                        {b.number} · {b.party?.name} · {money(b.total)}
                    </option>
                ))}
            </select>
            {id && (
                <>
                    <Table name="Bill matching"
                        rows={rows}
                        columns={[
                            { head: "Item", cell: (r) => r.item },
                            {
                                head: "Ordered",
                                num: true,
                                cell: (r) => (r.ordered_qty == null ? "-" : `${qty(r.ordered_qty)} @ ${money(r.ordered_price)}`),
                            },
                            { head: "Received", num: true, cell: (r) => (r.received_qty == null ? "-" : qty(r.received_qty)) },
                            { head: "Billed", num: true, cell: (r) => `${qty(r.billed_qty)} @ ${money(r.billed_price)}` },
                            {
                                head: "Result",
                                cell: (r) =>
                                    r.ok ? (
                                        <span className="good">Matches</span>
                                    ) : (
                                        <span className="bad">
                                            {r.ordered_qty == null
                                                ? "No order to compare"
                                                : r.price_diff
                                                  ? `Price differs by ${money(r.price_diff)}`
                                                  : "Quantity differs"}
                                        </span>
                                    ),
                            },
                        ]}
                    />
                    <Link className="button" href={`/purchases/bill/${id}`}>
                        Open bill
                    </Link>
                </>
            )}
        </>
    );
}
