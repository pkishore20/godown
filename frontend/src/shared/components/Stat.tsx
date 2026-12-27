"use client";
import { useState, type ReactNode } from "react";

/** The "Analytics" switch over a set of figures. Every screen with figures uses it. */
export function AnalyticsPanel({ children }: { children: ReactNode }) {
    const [open, setOpen] = useState(true);
    return (
        <div className="analytics">
            <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
                Analytics {open ? "▴" : "▾"}
            </button>
            {open && children}
        </div>
    );
}

/** One figure on a tinted card; put several in a "stats" row. */
export function Stat({ title, value, sub, tone }: { title: string; value: ReactNode; sub?: ReactNode; tone?: "bad" | "good" }) {
    return (
        <section className="tint">
            <span>{title}</span>
            <strong className={tone}>{value}</strong>
            {sub && <small>{sub}</small>}
        </section>
    );
}
