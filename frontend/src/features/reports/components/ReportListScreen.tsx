"use client";
import Link from "next/link";
import { useReports } from "@/features/reports/hooks/useReports";
import { PageHead } from "@/shared/components/PageHead";

export default function ReportListScreen() {
    const { data } = useReports();
    return (
        <>
            <PageHead title="Reports" note="Open one, pick dates, download as CSV." />
            <div className="tiles">
                {data?.map((r) => (
                    <Link key={r.key} href={`/reports/${r.key}`}>
                        {r.title}
                    </Link>
                ))}
            </div>
        </>
    );
}
