"use client";
import { useParams } from "next/navigation";
import { useApi } from "@/lib/api";
import { label, money, qty, day } from "@/lib/format";
import { usePeriod } from "@/components/Period";
import { PageHead, State, Table } from "@/components/ui";

const MONEY = /total|taxable|amount|value|due|days_|over_/;
const NUMBER = /qty|on_hand|reorder|documents/;

export default function Report() {
  const { key } = useParams<{ key: string }>();
  const { query, picker } = usePeriod();
  const { data, error } = useApi<any>(`reports/${key}?${query}`);
  if (!data) return <State error={error} loading />;
  const columns = Object.keys(data.rows[0] ?? {}).map((k) => ({
    head: label(k),
    num: MONEY.test(k) || NUMBER.test(k) || k === "not_due",
    cell: (r: any) => (MONEY.test(k) || k === "not_due" ? money(r[k]) : NUMBER.test(k) ? qty(r[k]) : k === "date" ? day(r[k]) : r[k] ?? "-"),
  }));
  return (
    <>
      <PageHead title={data.title}>
        {picker}
        <a className="button" href={`/api/v1/reports/${key}?${query}&format=csv`} download>Download CSV</a>
        <button onClick={() => window.print()}>Print</button>
      </PageHead>
      <Table rows={data.rows} columns={columns} empty="Nothing in this period." />
    </>
  );
}
