"use client";
import { useEffect, useRef, useState, type PointerEvent } from "react";

export type Line = { name: string; tone: "blue" | "black"; total?: number; values?: number[]; detail?: string };

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const HEIGHT = 260;
const PAD = { left: 46, right: 14, top: 10, bottom: 26 };

/** A round number at or above the largest value, so the four steps of the axis read well. */
const ceiling = (max: number) => {
    if (max <= 4) return 4;
    const step = 10 ** Math.floor(Math.log10(max));
    return [1, 2, 4, 5, 8, 10].map((n) => n * step).find((n) => n >= max)!;
};
const short = (v: number) =>
    v >= 1e7 ? `${+(v / 1e7).toFixed(1)}Cr` : v >= 1e5 ? `${+(v / 1e5).toFixed(1)}L` : v >= 1e3 ? `${+(v / 1e3).toFixed(1)}k` : String(+v.toFixed(1));

/** One year, month by month, as lines. Point at a month to read it. */
export default function TrendChart({
    title,
    year,
    onYear,
    lines,
    format,
    note,
}: {
    title: string;
    year: number;
    onYear: (year: number) => void;
    lines: Line[];
    format: (v: number) => string;
    note?: string;
}) {
    const box = useRef<HTMLDivElement>(null);
    const [width, setWidth] = useState(600);
    const [at, setAt] = useState<number | null>(null);
    useEffect(() => {
        const watch = new ResizeObserver(([entry]) => setWidth(Math.max(280, entry.contentRect.width)));
        watch.observe(box.current!);
        return () => watch.disconnect();
    }, []);

    const top = ceiling(Math.max(0, ...lines.flatMap((l) => l.values ?? [])));
    const x = (month: number) => PAD.left + (month * (width - PAD.left - PAD.right)) / 11;
    const y = (v: number) => PAD.top + (1 - v / top) * (HEIGHT - PAD.top - PAD.bottom);
    const point = (e: PointerEvent<SVGSVGElement>) => {
        const from = e.clientX - e.currentTarget.getBoundingClientRect().left;
        setAt(Math.min(11, Math.max(0, Math.round(((from - PAD.left) / (width - PAD.left - PAD.right)) * 11))));
    };
    const thisYear = new Date().getFullYear();
    // Every month of every line is zero, once the figures have arrived.
    const empty = lines.some((l) => l.values) && lines.every((l) => (l.values ?? []).every((v) => v === 0));

    return (
        <section className="card trend">
            <header className="panel-head">
                <h2>{title}</h2>
                <select aria-label={`${title} year`} value={year} onChange={(e) => onYear(Number(e.target.value))}>
                    <option value={thisYear}>This year</option>
                    <option value={thisYear - 1}>Last year</option>
                </select>
            </header>
            <div className="trend-totals">
                {lines.map((l) => (
                    <div key={l.name}>
                        <small>
                            <i className={l.tone} aria-hidden />
                            {l.name}
                        </small>
                        <strong>{l.total === undefined ? "-" : format(l.total)}</strong>
                        {l.detail && <small>{l.detail}</small>}
                    </div>
                ))}
                {note && <span className="pill grey">{note}</span>}
            </div>
            <div ref={box} className="trend-plot">
                {empty && (
                    <div className="no-data over">
                        <span>Data not found</span>
                    </div>
                )}
                <svg
                    width={width}
                    height={HEIGHT}
                    role="img"
                    aria-label={`${title}, month by month in ${year}`}
                    onPointerMove={point}
                    onPointerDown={point}
                    onPointerLeave={() => setAt(null)}
                >
                    {[0, 1, 2, 3, 4].map((n) => (
                        <g key={n}>
                            <line className="grid" x1={PAD.left} x2={width - PAD.right} y1={y((top * n) / 4)} y2={y((top * n) / 4)} />
                            <text x={PAD.left - 8} y={y((top * n) / 4) + 4} textAnchor="end">
                                {short((top * n) / 4)}
                            </text>
                        </g>
                    ))}
                    {MONTHS.map((m, i) => (
                        <text key={m} x={x(i)} y={HEIGHT - 6} textAnchor="middle">
                            {width < 420 ? m[0] : m.toUpperCase()}
                        </text>
                    ))}
                    {at !== null && <line className="cross" x1={x(at)} x2={x(at)} y1={PAD.top} y2={HEIGHT - PAD.bottom} />}
                    {lines.map((l) => (
                        <polyline key={l.name} className={l.tone} points={(l.values ?? []).map((v, i) => `${x(i)},${y(v)}`).join(" ")} />
                    ))}
                    {at !== null && lines.map((l) => l.values && <circle key={l.name} className={l.tone} cx={x(at)} cy={y(l.values[at])} r="4" />)}
                </svg>
                {at !== null && (
                    <div className="trend-tip" style={at > 6 ? { right: width - x(at) + 10 } : { left: x(at) + 10 }}>
                        <b>
                            {MONTHS[at]} {year}
                        </b>
                        {lines.map((l) => (
                            <span key={l.name}>
                                <i className={l.tone} aria-hidden />
                                {l.name}: {l.values ? format(l.values[at]) : "-"}
                            </span>
                        ))}
                    </div>
                )}
            </div>
            {/* The same figures for screen readers. */}
            {/* Wrapped, because a table ignores the hidden size and would stretch the page. */}
            <div className="sr-only">
                <table>
                    <caption>
                        {title} {year}
                    </caption>
                    <thead>
                        <tr>
                            <th>Month</th>
                            {lines.map((l) => (
                                <th key={l.name}>{l.name}</th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {MONTHS.map((m, i) => (
                            <tr key={m}>
                                <th>{m}</th>
                                {lines.map((l) => (
                                    <td key={l.name}>{l.values ? format(l.values[i]) : "-"}</td>
                                ))}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </section>
    );
}
