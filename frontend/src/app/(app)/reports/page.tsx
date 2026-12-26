"use client";
import Link from "next/link";
import { useApi } from "@/lib/api";
import { PageHead } from "@/components/ui";

export default function Reports() {
  const { data } = useApi<any[]>("reports");
  return (
    <>
      <PageHead title="Reports" note="Open one, pick dates, download as CSV." />
      <div className="tiles">{data?.map((r) => <Link key={r.key} href={`/reports/${r.key}`}>{r.title}</Link>)}</div>
    </>
  );
}
