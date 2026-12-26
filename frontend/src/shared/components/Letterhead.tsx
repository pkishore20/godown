import type { Company } from "@/shared/types";

export function Letterhead({ company, title, number, date }: { company: Company; title: string; number: string; date: string }) {
    return (
        <div className="head">
            <div>
                <h1>{company.name}</h1>
                <div>{company.address}</div>
                <div>{[company.phone, company.email].filter(Boolean).join(" · ")}</div>
                {company.gstin && (
                    <div>
                        <strong>GSTIN {company.gstin}</strong>
                    </div>
                )}
            </div>
            <div style={{ textAlign: "right" }}>
                <h2>{title}</h2>
                <div className="mono">{number}</div>
                <div>{date}</div>
            </div>
        </div>
    );
}
