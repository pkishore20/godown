"use client";
import { useBranchSummaries } from "@/features/dashboard/hooks/useDashboard";
import { PageHead } from "@/shared/components/PageHead";
import { Table } from "@/shared/components/Table";
import { money } from "@/shared/lib/format";

export default function AllBranchesScreen() {
    const { data } = useBranchSummaries();
    return (
        <>
            <PageHead title="All branches" note="This month, side by side." />
            <Table name="All branches"
                rows={data}
                columns={[
                    { head: "Branch", cell: (r) => r.name },
                    { head: "Sales this month", num: true, cell: (r) => money(r.sales_month) },
                    { head: "To collect", num: true, cell: (r) => money(r.receivable) },
                    { head: "Stock value", num: true, cell: (r) => money(r.stock_value) },
                ]}
            />
        </>
    );
}
