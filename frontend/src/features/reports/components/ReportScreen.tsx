"use client";
import { useParams } from "next/navigation";
import { useState } from "react";
import { reportFileUrl } from "@/features/reports/api";
import { useReport } from "@/features/reports/hooks/useReports";
import { ExportMenu, type FileFormat } from "@/shared/components/ExportMenu";
import { PageHead } from "@/shared/components/PageHead";
import { PrintMenu } from "@/shared/components/PrintMenu";
import { State } from "@/shared/components/State";
import { Table } from "@/shared/components/Table";
import { usePeriod } from "@/shared/hooks/usePeriod";
import { download } from "@/shared/lib/api";
import { printAs } from "@/shared/lib/print";
import { day, label, money, qty } from "@/shared/lib/format";
import { toast } from "@/shared/lib/toast";
import type { Report } from "@/features/reports/types";
import { DATE, MONEY, NUMBER, WORDS } from "@/features/reports/columns";

/** What a cell reads as, which is also what its filter looks through. */
function shown(key: string, value: any): string {
    if (value === null || value === undefined || value === "") return "-";
    if (MONEY.includes(key)) return money(value);
    if (NUMBER.includes(key)) return qty(value);
    if (DATE.includes(key)) return day(value);
    return WORDS.includes(key) ? label(String(value)) : String(value);
}

/** Text matches anywhere in the cell. For figures, ">500" and "<500" compare. */
function passes(key: string, value: unknown, wanted: string) {
    const text = wanted.trim().toLowerCase();
    if (!text) return true;
    const compared = (MONEY.includes(key) || NUMBER.includes(key)) && text.match(/^([<>])\s*(-?[\d.]+)$/);
    if (compared) return compared[1] === ">" ? Number(value) > Number(compared[2]) : Number(value) < Number(compared[2]);
    const cell = shown(key, value).toLowerCase();
    return cell.includes(text) || cell.replace(/[₹,]/g, "").includes(text);
}

export default function ReportScreen() {
    const { key } = useParams<{ key: string }>();
    const { query, picker } = usePeriod();
    const { data, error } = useReport(key, query);
    const [filters, setFilters] = useState<Record<string, string>>({});
    if (!data) return <State error={error} loading />;

    const keys = Object.keys(data.rows[0] ?? {});
    const filtering = keys.some((k) => filters[k]?.trim());
    const rows = data.rows.filter((r) => keys.every((k) => passes(k, r[k], filters[k] ?? "")));
    const columns = keys.map((k) => {
        const figure = MONEY.includes(k) || NUMBER.includes(k);
        return {
            head: label(k),
            num: figure,
            cell: (r: Report["rows"][number]) => shown(k, r[k]),
            filter: (
                <input
                    aria-label={`Filter ${label(k)}`}
                    placeholder={figure ? "> or <" : "Filter"}
                    value={filters[k] ?? ""}
                    onChange={(e) => setFilters({ ...filters, [k]: e.target.value })}
                />
            ),
        };
    });

    /** With filters on, the file holds the rows on screen rather than the whole report. */
    const save = (format: FileFormat) => {
        // Figures go in as numbers, as in the whole report, so they can still be added up.
        const table = [keys.map(label), ...rows.map((r) => keys.map((k) => String(r[k] ?? "")))];
        download("exports", { name: key, format, rows: table }, `${key}.${format}`).catch((e: Error) => toast(e.message));
    };

    return (
        <>
            <PageHead title={data.title}>
                {picker}
                {filtering && <button onClick={() => setFilters({})}>Clear filters</button>}
                {filtering ? <ExportMenu onPick={save} /> : <ExportMenu href={(format) => reportFileUrl(key, query).replace("format=csv", `format=${format}`)} />}
                <PrintMenu onPick={printAs} />
            </PageHead>
            <Table rows={rows} columns={columns} empty="Nothing in this period." />
        </>
    );
}
