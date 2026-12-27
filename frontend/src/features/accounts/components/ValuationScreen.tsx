"use client";
import { useValuation } from "@/features/accounts/hooks/useAccounts";
import { PageHead } from "@/shared/components/PageHead";
import { AnalyticsPanel, Stat } from "@/shared/components/Stat";
import { State } from "@/shared/components/State";
import { Table } from "@/shared/components/Table";
import { Tag } from "@/shared/components/Tag";
import { money, qty } from "@/shared/lib/format";

export default function ValuationScreen() {
    const { data: d, error } = useValuation();
    if (!d) return <State error={error} loading />;
    return (
        <>
            <PageHead title="Valuation" note="Weighted average cost." />
            <AnalyticsPanel>
                <div className="stats">
                    <Stat title="Stock at cost" value={money(d.total_value)} />
                    <Stat title="Stock at sale price" value={money(d.total_retail)} />
                </div>
            </AnalyticsPanel>
            <Table name="Stock valuation"
                rows={d.rows.map((r) => ({ ...r, id: r.item_id }))}
                href={(r) => `/items/${r.id}`}
                columns={[
                    { head: "Code", cell: (r) => <Tag>{r.sku}</Tag> },
                    { head: "Item", cell: (r) => r.name },
                    { head: "On hand", num: true, cell: (r) => qty(r.on_hand) },
                    { head: "Avg cost", num: true, cell: (r) => money(r.avg_cost) },
                    { head: "Value", num: true, cell: (r) => money(r.value) },
                ]}
            />
        </>
    );
}
