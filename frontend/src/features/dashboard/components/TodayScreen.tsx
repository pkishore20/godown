"use client";
import Link from "next/link";
import DecisionList from "@/features/advisor/components/DecisionList";
import { useDashboard } from "@/features/dashboard/hooks/useDashboard";
import { PageHead } from "@/shared/components/PageHead";
import { State } from "@/shared/components/State";
import { useSession } from "@/shared/hooks/useSession";
import { day, money } from "@/shared/lib/format";

export default function TodayScreen() {
    const { user, can } = useSession();
    const { data: d, error } = useDashboard();
    if (!d) return <State error={error} loading />;
    const max = Math.max(1, ...d.trend.map((t) => t.total));
    const activity = [
        { n: d.to_pack, text: "To be packed", href: "/sales/pick-pack", show: can("sales.view") },
        { n: d.to_invoice, text: "To be invoiced", href: "/sales/delivery_challan", show: can("sales.view") },
        { n: d.approvals, text: "Waiting for approval", href: "/actions", show: true },
        { n: d.low_stock, text: "Low stock items", href: "/reports/low-stock", show: true, alert: d.low_stock > 0 },
    ].filter((a) => a.show);
    const facts: [string, string | null][] = [
        ["Sales today", d.sales_today === null ? null : money(d.sales_today)],
        ["Sales this month", d.sales_month === null ? null : money(d.sales_month)],
        ["Purchases this month", d.purchases_month === null ? null : money(d.purchases_month)],
        ["Money to collect", d.receivable === null ? null : money(d.receivable)],
        ["Stock value", d.stock_value === null ? null : money(d.stock_value)],
    ];
    return (
        <>
            <PageHead title={`Hello, ${user.name.split(" ")[0]}`} note={day(new Date().toISOString())}>
                {can("purchases.edit") && (
                    <Link className="button" href="/purchases/purchase_order/new">
                        New purchase order
                    </Link>
                )}
                {can("sales.edit") && (
                    <Link className="button primary" href="/sales/invoice/new">
                        New invoice
                    </Link>
                )}
            </PageHead>
            <div className="overview">
                <section className="card">
                    <h2>To do</h2>
                    <div className="activity">
                        {activity.map((a) => (
                            <Link key={a.text} href={a.href} className={a.alert ? "alert" : undefined}>
                                <strong>{a.n}</strong>
                                {a.text}
                            </Link>
                        ))}
                    </div>
                </section>
                <section className="card facts">
                    <h2>Summary</h2>
                    {facts.map(
                        ([k, v]) =>
                            v !== null && (
                                <div key={k}>
                                    <span>{k}</span>
                                    <b className="mono">{v}</b>
                                </div>
                            ),
                    )}
                </section>
            </div>
            <div className="cols">
                {d.trend.length > 0 && (
                    <section className="card">
                        <h2>Sales, last 14 days</h2>
                        <div className="chart" role="img" aria-label="Daily sales for the last 14 days">
                            {d.trend.map((t) => (
                                <div
                                    key={t.date}
                                    style={{ height: `${(t.total / max) * 100}%` }}
                                    title={`${day(t.date)}: ${money(t.total)}`}
                                />
                            ))}
                        </div>
                    </section>
                )}
                <section className="card">
                    <h2>Needs attention</h2>
                    <DecisionList items={d.actions} />
                </section>
            </div>
        </>
    );
}
