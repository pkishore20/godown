"use client";
import { useState } from "react";
import { monthStart, today } from "@/shared/lib/format";

export function usePeriod() {
    const [from, setFrom] = useState(monthStart());
    const [to, setTo] = useState(today());
    const picker = (
        <span className="actions">
            <input type="date" aria-label="From" value={from} onChange={(e) => e.target.value && setFrom(e.target.value)} />
            <input type="date" aria-label="To" value={to} onChange={(e) => e.target.value && setTo(e.target.value)} />
        </span>
    );
    return { query: `from=${from}&to=${to}`, picker };
}
