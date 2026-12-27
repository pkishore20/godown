"use client";
import { useState } from "react";
import { closeDay } from "@/features/advisor/api";
import { useDaySheet, useLeaks } from "@/features/advisor/hooks/useAdvisor";
import { useBranches } from "@/features/stock/hooks/useStock";
import { Form } from "@/shared/components/Form";
import { PageHead } from "@/shared/components/PageHead";
import { AnalyticsPanel, Stat } from "@/shared/components/Stat";
import { State } from "@/shared/components/State";
import { Table } from "@/shared/components/Table";
import { useSession } from "@/shared/hooks/useSession";
import { day, money, qty, today } from "@/shared/lib/format";

export default function CloseDayScreen() {
    const { user, can } = useSession();
    const { data: branches } = useBranches();
    const [branch, setBranch] = useState("");
    const [date, setDate] = useState(today());
    const id = branch || String(user.branch_id ?? branches?.[0]?.id ?? "");
    const { data: d, error } = useDaySheet(id, date, can("accounts.create"));
    const { data: leaks } = useLeaks();
    return (
        <>
            <PageHead title="Close day & leak watch">
                <select aria-label="Branch" value={id} onChange={(e) => setBranch(e.target.value)}>
                    {branches?.map((b) => (
                        <option key={b.id} value={b.id}>
                            {b.name}
                        </option>
                    ))}
                </select>
                <input
                    type="date"
                    aria-label="Date"
                    max={today()}
                    value={date}
                    onChange={(e) => e.target.value && setDate(e.target.value)}
                />
            </PageHead>
            {d ? (
                <>
                    <AnalyticsPanel>
                        <div className="stats">
                            <Stat title="Cash received" value={money(d.cash_in)} />
                            <Stat title="Cash paid" value={money(d.cash_paid)} />
                            <Stat title="Cash expenses" value={money(d.cash_expenses)} />
                            <Stat title="Drawer should hold" value={money(d.expected_cash)} />
                        </div>
                    </AnalyticsPanel>
                    <div className="card">
                        {d.closed ? (
                            <p>
                                Closed. Counted {money(d.closed.counted_cash)}, difference{" "}
                                <strong className={d.closed.variance < 0 ? "bad" : "good"}>{money(d.closed.variance)}</strong>.
                            </p>
                        ) : (
                            <Form
                                key={`${id}-${date}`}
                                fields={[
                                    { name: "counted_cash", label: "Cash counted in drawer", type: "number", required: true },
                                    { name: "notes", label: "Notes" },
                                ]}
                                submit="Close this day"
                                onSubmit={(v) =>
                                    closeDay({
                                        branch_id: Number(id),
                                        date,
                                        counted_cash: Number(v.counted_cash),
                                        notes: v.notes || undefined,
                                    })
                                }
                            />
                        )}
                    </div>
                </>
            ) : (
                can("accounts.create") && <State error={error} loading />
            )}
            {leaks && (
                <>
                    <h2>Leak watch, last 30 days</h2>
                    <h3>Sold below cost</h3>
                    <Table
                        rows={leaks.below_cost}
                        href={(r) => `/sales/invoice/${r.id}`}
                        empty="None."
                        columns={[
                            { head: "Invoice", cell: (r) => r.number },
                            { head: "Item", cell: (r) => r.name },
                            { head: "Lost", num: true, cell: (r) => money(r.loss) },
                        ]}
                    />
                    <h3>Large discounts</h3>
                    <Table
                        rows={leaks.heavy_discounts}
                        href={(r) => `/sales/invoice/${r.id}`}
                        empty="None."
                        columns={[
                            { head: "Invoice", cell: (r) => r.number },
                            { head: "Item", cell: (r) => r.description },
                            { head: "Discount %", num: true, cell: (r) => qty(r.discount_pct) },
                        ]}
                    />
                    <h3>Stock written off</h3>
                    <Table
                        rows={leaks.stock_written_off}
                        empty="None."
                        columns={[
                            { head: "Date", cell: (r) => day(r.created_at) },
                            { head: "Item", cell: (r) => r.item.name },
                            { head: "By", cell: (r) => r.user?.name },
                            { head: "Qty", num: true, cell: (r) => qty(r.qty) },
                        ]}
                    />
                    <h3>Cash short</h3>
                    <Table
                        rows={leaks.cash_short}
                        empty="None."
                        columns={[
                            { head: "Date", cell: (r) => day(r.date) },
                            { head: "Short by", num: true, cell: (r) => money(-r.variance) },
                            { head: "Note", cell: (r) => r.notes || "-" },
                        ]}
                    />
                    <h3>Cancelled invoices</h3>
                    <Table
                        rows={leaks.cancelled}
                        href={(r) => `/sales/invoice/${r.id}`}
                        empty="None."
                        columns={[
                            { head: "Invoice", cell: (r) => r.number },
                            { head: "Reason", cell: (r) => r.meta?.cancel_reason },
                            { head: "Amount", num: true, cell: (r) => money(r.total) },
                        ]}
                    />
                </>
            )}
        </>
    );
}
