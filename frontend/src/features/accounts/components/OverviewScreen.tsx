"use client";
import { useAccountsOverview } from "@/features/accounts/hooks/useAccounts";
import { PageHead } from "@/shared/components/PageHead";
import { AnalyticsPanel, Stat } from "@/shared/components/Stat";
import { State } from "@/shared/components/State";
import { usePeriod } from "@/shared/hooks/usePeriod";
import { money } from "@/shared/lib/format";

export default function OverviewScreen() {
    const { query, picker } = usePeriod();
    const { data: d, error } = useAccountsOverview(query);
    return (
        <>
            <PageHead title="Accounts overview">{picker}</PageHead>
            {!d ? (
                <State error={error} loading />
            ) : (
                <>
                    {/* A figure the role may not see arrives as null and is left out. */}
                    <AnalyticsPanel>
                        <div className="stats">
                            <Stat title="Sales (before tax)" value={money(d.sales)} />
                            {d.cost_of_goods !== null && <Stat title="Cost of goods sold" value={money(d.cost_of_goods)} />}
                            {d.gross_profit !== null && <Stat title="Gross profit" value={money(d.gross_profit)} tone={d.gross_profit < 0 ? "bad" : "good"} />}
                            <Stat title="Expenses" value={money(d.expenses)} />
                            {d.net_profit !== null && <Stat title="Net profit" value={money(d.net_profit)} tone={d.net_profit < 0 ? "bad" : "good"} />}
                        </div>
                        <div className="stats">
                            <Stat title="To collect (all time)" value={money(d.receivable)} />
                            {d.payable !== null && <Stat title="To pay (all time)" value={money(d.payable)} />}
                            <Stat title="Collected in period" value={money(d.collected)} />
                            {d.paid_out !== null && <Stat title="Paid out in period" value={money(d.paid_out)} />}
                            {d.purchases !== null && <Stat title="Purchases (before tax)" value={money(d.purchases)} />}
                        </div>
                    </AnalyticsPanel>
                </>
            )}
        </>
    );
}
