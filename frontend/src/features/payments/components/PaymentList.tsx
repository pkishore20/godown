"use client";
import { useState } from "react";
import { cancelPayment, paymentListPath } from "@/features/payments/api";
import PaymentForm from "@/features/payments/components/PaymentForm";
import { Badge } from "@/shared/components/Badge";
import { List } from "@/shared/components/List";
import { PageHead } from "@/shared/components/PageHead";
import { Tag } from "@/shared/components/Tag";
import { useAction } from "@/shared/hooks/useAction";
import { day, label, money } from "@/shared/lib/format";
import type { Payment } from "@/features/payments/types";

export default function PaymentList({ direction }: { direction: "in" | "out" }) {
    const [open, setOpen] = useState(false);
    const { run } = useAction();
    const title = direction === "in" ? "Payments received" : "Payments made";
    return (
        <>
            <PageHead title={title}>
                <button className="primary" onClick={() => setOpen(true)}>
                    Record payment
                </button>
            </PageHead>
            <List<Payment>
                path={paymentListPath(direction)}
                empty="No payments recorded yet."
                columns={[
                    { head: "Number", cell: (r) => <Tag>{r.number}</Tag> },
                    { head: "Date", cell: (r) => day(r.date) },
                    { head: direction === "in" ? "From" : "To", cell: (r) => r.party?.name ?? "Walk-in" },
                    { head: "Method", cell: (r) => label(r.method) },
                    { head: "Status", cell: (r) => <Badge value={r.status} /> },
                    { head: "Amount", num: true, cell: (r) => money(r.amount) },
                    {
                        head: "Actions",
                        cell: (r) => (
                            <span className="actions">
                                <a className="button" href={`/print/payment/${r.id}`} target="_blank">
                                    Receipt
                                </a>
                                {r.status === "posted" && (
                                    <button
                                        className="danger"
                                        onClick={() =>
                                            window.confirm(`Cancel ${r.number}? The amount becomes due again.`) &&
                                            run(() => cancelPayment(r.id), "Payment cancelled")
                                        }
                                    >
                                        Cancel
                                    </button>
                                )}
                            </span>
                        ),
                    },
                ]}
            />
            {open && <PaymentForm direction={direction} onClose={() => setOpen(false)} />}
        </>
    );
}
