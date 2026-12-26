"use client";
import { useApi } from "@/lib/api";

export function usePrintData(path: string) {
  const { data: session, error: e1 } = useApi<any>("auth/me");
  const { data, error: e2 } = useApi<any>(path);
  return { company: session?.company, data, error: e1 || e2 };
}

export function Letterhead({ company, title, number, date }: { company: any; title: string; number: string; date: string }) {
  return (
    <div className="head">
      <div>
        <h1>{company.name}</h1>
        <div>{company.address}</div>
        <div>{[company.phone, company.email].filter(Boolean).join(" · ")}</div>
        {company.gstin && <div><strong>GSTIN {company.gstin}</strong></div>}
      </div>
      <div style={{ textAlign: "right" }}><h2>{title}</h2><div className="mono">{number}</div><div>{date}</div></div>
    </div>
  );
}
