"use client";
import { useAccountsOverview } from "@/features/accounts/hooks/useAccounts";
import { PageHead } from "@/shared/components/PageHead";
import { Stat } from "@/shared/components/Stat";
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
                    <div className="stats">
                        <Stat title="Sales (before tax)" value={money(d.sales)} />
                        <Stat title="Cost of goods sold" value={money(d.cost_of_goods)} />
                        <Stat title="Gross profit" value={money(d.gross_profit)} tone={d.gross_profit < 0 ? "bad" : "good"} />
                        <Stat title="Expenses" value={money(d.expenses)} />
                        <Stat title="Net profit" value={money(d.net_profit)} tone={d.net_profit < 0 ? "bad" : "good"} />
                    </div>
                    <div className="stats">
                        <Stat title="To collect (all time)" value={money(d.receivable)} />
                        <Stat title="To pay (all time)" value={money(d.payable)} />
                        <Stat title="Collected in period" value={money(d.collected)} />
                        <Stat title="Paid out in period" value={money(d.paid_out)} />
                        <Stat title="Purchases (before tax)" value={money(d.purchases)} />
                    </div>
                </>
            )}
        </>
    );
}
