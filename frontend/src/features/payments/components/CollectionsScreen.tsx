"use client";
import Link from "next/link";
import { useState } from "react";
import { useDocs } from "@/features/documents/hooks/useDocuments";
import { COLLECTIONS, matchReceipt } from "@/features/payments/api";
import { Badge } from "@/shared/components/Badge";
import { Filter } from "@/shared/components/Filter";
import { List } from "@/shared/components/List";
import { Modal } from "@/shared/components/Modal";
import { PageHead } from "@/shared/components/PageHead";
import { Tag } from "@/shared/components/Tag";
import { useAction } from "@/shared/hooks/useAction";
import { useSession } from "@/shared/hooks/useSession";
import { filterQuery } from "@/shared/lib/filters";
import { day, label, money } from "@/shared/lib/format";
import type { Receipt } from "@/features/payments/types";

export default function CollectionsScreen() {
    const { can } = useSession();
    const [matching, setMatching] = useState<Receipt | null>(null);
    const [doc, setDoc] = useState("");
    const { data: unpaid } = useDocs("invoice", !!matching);
    const { busy, run } = useAction();
    const [filter, setFilter] = useState<Record<string, string>>({});
    const query = filterQuery(filter);
    return (
        <>
            <PageHead
                title="Collections"
                note="Bank and gateway receipts, matched to invoices automatically when the invoice number is in the narration."
            >
                {can("settings.manage") && (
                    <Link className="button" href="/settings/import">
                        Import bank file
                    </Link>
                )}
            </PageHead>
            <List<Receipt>
                path={`${COLLECTIONS}?${query}`}
                tools={
                    <Filter
                        groups={[
                            { key: "date", text: "Date", date: true },
                            { key: "status", text: "Status", options: ["matched", "unmatched"].map((v) => ({ value: v, text: label(v) })) },
                        ]}
                        value={filter}
                        onApply={setFilter}
                    />
                }
                empty="No receipts yet. Import a bank statement or connect your gateway."
                columns={[
                    { head: "Reference", sort: "reference", cell: (r) => <Tag>{r.reference}</Tag> },
                    { head: "Date", sort: "date", cell: (r) => day(r.date) },
                    { head: "Narration", sort: "narration", cell: (r) => r.narration || "-" },
                    { head: "Amount", sort: "amount", num: true, cell: (r) => money(r.amount) },
                    { head: "Status", sort: "status", cell: (r) => <Badge value={r.status} /> },
                    {
                        head: "Actions",
                        cell: (r) =>
                            r.status === "unmatched" && can("accounts.edit") && (
                                <button
                                    onClick={() => {
                                        setDoc("");
                                        setMatching(r);
                                    }}
                                >
                                    Match
                                </button>
                            ),
                    },
                ]}
            />
            {matching && (
                <Modal title={`Match ${money(matching.amount)}`} onClose={() => setMatching(null)}>
                    <label className="field">
                        <span>Unpaid invoice</span>
                        <select value={doc} onChange={(e) => setDoc(e.target.value)}>
                            <option value="">Choose…</option>
                            {unpaid?.data
                                .filter((d) => d.balance > 0 && d.party)
                                .map((d) => (
                                    <option key={d.id} value={d.id}>
                                        {d.number} · {d.party?.name} · {money(d.balance)}
                                    </option>
                                ))}
                        </select>
                    </label>
                    <p>
                        <button
                            className="primary"
                            disabled={!doc || busy}
                            onClick={async () => (await run(() => matchReceipt(matching!.id, Number(doc)), "Matched")) && setMatching(null)}
                        >
                            Match receipt
                        </button>
                    </p>
                </Modal>
            )}
        </>
    );
}
