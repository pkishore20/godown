"use client";
import { useApi } from "@/lib/api";
import { money } from "@/lib/format";
import { PageHead, Table } from "@/components/ui";

export default function Branches() {
  const { data } = useApi<any[]>("dashboard/branches");
  return (
    <>
      <PageHead title="All branches" note="This month, side by side." />
      <Table rows={data} columns={[
        { head: "Branch", cell: (r: any) => r.name },
        { head: "Sales this month", num: true, cell: (r: any) => money(r.sales_month) },
        { head: "To collect", num: true, cell: (r: any) => money(r.receivable) },
        { head: "Stock value", num: true, cell: (r: any) => money(r.stock_value) },
      ]} />
    </>
  );
}
