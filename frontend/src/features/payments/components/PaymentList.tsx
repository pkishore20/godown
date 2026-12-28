"use client";
import { useState } from "react";
import { cancelPayment, paymentListPath, paymentSummaryPath } from "@/features/payments/api";
import PaymentForm from "@/features/payments/components/PaymentForm";
import { Analytics } from "@/shared/components/Analytics";
import { Badge } from "@/shared/components/Badge";
import { Filter } from "@/shared/components/Filter";
import { useFormPage } from "@/shared/components/FormPage";
import { List } from "@/shared/components/List";
import { PageHead } from "@/shared/components/PageHead";
import { Tag } from "@/shared/components/Tag";
import { useAction } from "@/shared/hooks/useAction";
import { useSession } from "@/shared/hooks/useSession";
import { filterQuery } from "@/shared/lib/filters";
import { day, label, money } from "@/shared/lib/format";
import type { Payment } from "@/features/payments/types";

export default function PaymentList({ direction }: { direction: "in" | "out" }) {
    const [open, openForm, closeForm] = useFormPage<true>();
    const { run } = useAction();
    const { can } = useSession();
    const side = direction === "in" ? "sales" : "purchases";
    const may = (action: string) => can(`${side}.${action}`) || can(`accounts.${action}`);
    const [filter, setFilter] = useState<Record<string, string>>({});
    const query = filterQuery(filter);
    const title = direction === "in" ? "Payments received" : "Payments made";
    if (open) return <PaymentForm direction={direction} onClose={closeForm} />;
    return (
        <>
            <PageHead title={title}>
                {may("create") && (
                    <button className="primary" onClick={() => openForm(true)}>
                        Record payment
                    </button>
                )}
            </PageHead>
            <List<Payment>
                href={(r) => `/print/payment/${r.id}`}
                path={paymentListPath(direction, query)}
                tools={
                    <Filter
                        groups={[
                            { key: "date", text: "Date", date: true },
                            { key: "method", text: "Payment mode", options: ["cash", "upi", "bank", "card", "cheque"].map((v) => ({ value: v, text: label(v) })) },
                            { key: "status", text: "Status", options: ["posted", "cancelled"].map((v) => ({ value: v, text: label(v) })) },
                        ]}
                        value={filter}
                        onApply={setFilter}
                    />
                }
                analytics={
                    may("analytics") && <Analytics
                        path={paymentSummaryPath(direction, query)}
                        cards={[
                            { key: "total", title: direction === "in" ? "Total received" : "Total paid" },
                            { key: "cash", title: "In cash" },
                            { key: "other", title: "Other modes" },
                        ]}
                    />
                }
                empty="No payments recorded yet."
                columns={[
                    { head: "Number", sort: "number", cell: (r) => <Tag>{r.number}</Tag> },
                    { head: "Date", sort: "date", cell: (r) => day(r.date) },
                    { head: direction === "in" ? "From" : "To", sort: "party", cell: (r) => r.party?.name ?? "Walk-in" },
                    { head: "Mode", sort: "method", cell: (r) => (r.method === "upi" ? "UPI" : label(r.method)) },
                    { head: "Amount", sort: "amount", num: true, cell: (r) => money(r.amount) },
                    {
                        head: "",
                        cell: (r) =>
                            r.status !== "posted" ? (
                                <Badge value={r.status} />
                            ) : (
                                may("delete") && (
                                    <button
                                        className="danger"
                                        onClick={() =>
                                            window.confirm(`Cancel ${r.number}? The amount becomes due again.`) &&
                                            run(() => cancelPayment(r.id), "Payment cancelled")
                                        }
                                    >
                                        Cancel
                                    </button>
                                )
                            ),
                    },
                ]}
            />
        </>
    );
}
