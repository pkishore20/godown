"use client";
import { useParams } from "next/navigation";
import { reportFileUrl } from "@/features/reports/api";
import { useReport } from "@/features/reports/hooks/useReports";
import { PageHead } from "@/shared/components/PageHead";
import { State } from "@/shared/components/State";
import { Table } from "@/shared/components/Table";
import { usePeriod } from "@/shared/hooks/usePeriod";
import { day, label, money, qty } from "@/shared/lib/format";
import type { Report } from "@/features/reports/types";

const MONEY = /total|taxable|amount|value|due|days_|over_/;
const NUMBER = /qty|on_hand|reorder|documents/;

export default function ReportScreen() {
    const { key } = useParams<{ key: string }>();
    const { query, picker } = usePeriod();
    const { data, error } = useReport(key, query);
    if (!data) return <State error={error} loading />;
    const columns = Object.keys(data.rows[0] ?? {}).map((k) => ({
        head: label(k),
        num: MONEY.test(k) || NUMBER.test(k) || k === "not_due",
        cell: (r: Report["rows"][number]) =>
            MONEY.test(k) || k === "not_due" ? money(r[k]) : NUMBER.test(k) ? qty(r[k]) : k === "date" ? day(r[k]) : (r[k] ?? "-"),
    }));
    return (
        <>
            <PageHead title={data.title}>
                {picker}
                <a className="button" href={reportFileUrl(key, query)} download>
                    Download CSV
                </a>
                <button onClick={() => window.print()}>Print</button>
            </PageHead>
            <Table rows={data.rows} columns={columns} empty="Nothing in this period." />
        </>
    );
}
