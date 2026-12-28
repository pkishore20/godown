"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useReports } from "@/features/reports/hooks/useReports";
import { Icon } from "@/shared/components/Icon";
import { PageHead } from "@/shared/components/PageHead";
import { State } from "@/shared/components/State";
import { useAction } from "@/shared/hooks/useAction";
import { useSession } from "@/shared/hooks/useSession";
import { useApi } from "@/shared/hooks/useApi";
import { api } from "@/shared/lib/api";
import { label, today } from "@/shared/lib/format";
import { RANGES, rangeDates } from "@/shared/lib/ranges";

type Options = {
    columns: string[];
    amount: string | null;
    dated: boolean;
    filter: { key: string; text: string; options: string[] };
};

const DATES = [...RANGES.filter((r) => r.value !== "year"), { value: "custom", text: "Custom date" }];

/** A list of tick boxes with "Select all" first. */
function Checks({ options, chosen, onChange }: { options: string[]; chosen: string[]; onChange: (v: string[]) => void }) {
    return (
        <div className="checks">
            <label>
                <input type="checkbox" checked={options.length > 0 && chosen.length === options.length} onChange={(e) => onChange(e.target.checked ? options : [])} />
                Select all
            </label>
            {options.map((o) => (
                <label key={o}>
                    <input type="checkbox" checked={chosen.includes(o)} onChange={(e) => onChange(e.target.checked ? [...chosen, o] : chosen.filter((c) => c !== o))} />
                    {label(o)}
                </label>
            ))}
        </div>
    );
}

export default function GenerateReportScreen() {
    const router = useRouter();
    const { data: kinds, error } = useReports();
    // The report is chosen on the boxes page and arrives in the address.
    const report = useSearchParams().get("report") ?? "";
    const { can } = useSession();
    const [range, setRange] = useState("month");
    const [format, setFormat] = useState("csv");
    const [custom, setCustom] = useState({ from: "", to: "" });
    const [amount, setAmount] = useState({ min: "", max: "" });
    const [name, setName] = useState<string | null>(null);
    // null means "not touched": every column.
    const [columns, setColumns] = useState<string[] | null>(null);
    // Ticked values of the report's filter (customers, warehouses …); none keeps all.
    const [only, setOnly] = useState<string[]>([]);
    const { busy, run } = useAction();
    const { data: options } = useApi<Options>(report ? `reports/saved/options?report=${report}` : null);

    const dates = range === "custom" ? custom : rangeDates(range);
    // A period that runs past today ends today.
    const to = dates.to && dates.to > today() ? today() : dates.to;
    const title = kinds?.find((k) => k.key === report)?.title ?? "";
    const suggested = report ? [title.split(" ").map(label).join(""), dates.from?.replace(/-/g, ""), to?.replace(/-/g, "")].filter(Boolean).join("_") : "";
    const chosen = columns ?? options?.columns ?? [];

    const generate = async (e: FormEvent) => {
        e.preventDefault();
        const num = (v: string) => (v === "" ? undefined : Number(v));
        const done = await run(
            () =>
                api("reports/saved", "POST", {
                    report,
                    format,
                    name: (name ?? suggested) || undefined,
                    from: dates.from,
                    to,
                    columns: chosen,
                    only: only.length ? only : undefined,
                    min_amount: num(amount.min),
                    max_amount: num(amount.max),
                }),
            "Report generated",
        );
        if (done) router.push("/reports/saved");
    };

    if (!kinds) return <State error={error} loading />;

    // No report chosen yet: one box for each kind of report.
    if (!report || !title)
        return (
            <>
                <PageHead title="Generate report" note="Choose a report." />
                <div className="report-boxes">
                    {kinds.map((k) => (
                        <Link key={k.key} href={can("reports.create") ? `/reports/generate?report=${k.key}` : `/reports/${k.key}`}>
                            <Icon d="M6 3h9l4 4v14H6zM9 12h7M9 16h7" />
                            <strong>{k.title}</strong>
                            <small>{can("reports.create") ? "Generate" : "Open"}</small>
                        </Link>
                    ))}
                </div>
            </>
        );

    return (
        <form onSubmit={generate}>
            <PageHead title={title} note="Generate report" />
            <section className="card">
                <div className="one-line">
                    <label className="field">
                        <span>
                            File name <em>*</em>
                        </span>
                        <input required maxLength={120} value={name ?? suggested} onChange={(e) => setName(e.target.value)} />
                    </label>
                    <label className="field">
                        <span>File format</span>
                        <select value={format} onChange={(e) => setFormat(e.target.value)}>
                            <option value="csv">CSV</option>
                            <option value="xlsx">Excel (.xlsx)</option>
                            <option value="pdf">PDF</option>
                        </select>
                    </label>
                    <label className="field">
                        <span>
                            Date <em>*</em>
                        </span>
                        <select value={range} onChange={(e) => setRange(e.target.value)}>
                            {DATES.map((d) => (
                                <option key={d.value} value={d.value}>
                                    {d.text}
                                </option>
                            ))}
                        </select>
                    </label>
                    {range === "custom" &&
                        (["from", "to"] as const).map((end) => (
                            <label key={end} className="field">
                                <span>
                                    {end === "from" ? "Start date" : "End date"} <em>*</em>
                                </span>
                                <input
                                    type="date"
                                    required
                                    min={end === "to" ? custom.from : undefined}
                                    max={today()}
                                    value={custom[end]}
                                    onChange={(e) => setCustom({ ...custom, [end]: e.target.value })}
                                />
                            </label>
                        ))}
                    {(["min", "max"] as const).map((end) => (
                        <label key={end} className="field">
                            <span>{end === "min" ? "Minimum amount" : "Maximum amount"}</span>
                            <input
                                type="number"
                                step="any"
                                min={end === "max" && amount.min !== "" ? amount.min : 0}
                                placeholder="Enter amount"
                                disabled={!!options && !options.amount}
                                value={amount[end]}
                                onChange={(e) => setAmount({ ...amount, [end]: e.target.value })}
                            />
                        </label>
                    ))}
                </div>
            </section>

            {options && (
                <section className="card">
                    <div className="row-line">
                        <h2>
                            Columns <em>*</em>
                        </h2>
                        <Checks options={options.columns} chosen={chosen} onChange={setColumns} />
                    </div>
                    {!options.dated && <small className="muted">This report always shows the position as of today.</small>}
                </section>
            )}

            {options && (
                <section className="card">
                    <div className="row-line">
                        <h2>Filter</h2>
                        <div className="checks filter-checks">
                            {options.filter.options.length === 0 ? (
                                <span className="muted">No {options.filter.text.toLowerCase()} to choose yet.</span>
                            ) : (
                                <>
                                    <label className="all">
                                        <input type="checkbox" checked={only.length === options.filter.options.length} onChange={(e) => setOnly(e.target.checked ? options.filter.options : [])} />
                                        Select all ({options.filter.text})
                                    </label>
                                    {options.filter.options.map((o) => (
                                        <label key={o}>
                                            <input type="checkbox" checked={only.includes(o)} onChange={(e) => setOnly(e.target.checked ? [...only, o] : only.filter((v) => v !== o))} />
                                            {options.filter.key === "type" ? label(o) : o}
                                        </label>
                                    ))}
                                </>
                            )}
                        </div>
                    </div>
                </section>
            )}

            <div className="save-bar">
                <Link className="button" href="/reports/generate">
                    Cancel
                </Link>
                <button className="primary" disabled={busy || !report || !chosen.length}>
                    {busy ? "Generating…" : "Generate report"}
                </button>
            </div>
        </form>
    );
}
