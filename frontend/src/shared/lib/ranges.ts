/** The named periods offered by the home panels and list filters. */
export const RANGES = [
    { value: "today", text: "Today" },
    { value: "week", text: "Last 7 days" },
    { value: "month", text: "Current month" },
    { value: "last_month", text: "Last month" },
    { value: "year", text: "This year" },
];

const iso = (d: Date) => d.toLocaleDateString("en-CA");

export function rangeDates(range: string): { from?: string; to?: string } {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth();
    if (range === "today") return { from: iso(now), to: iso(now) };
    if (range === "yesterday") {
        const before = new Date(y, m, now.getDate() - 1);
        return { from: iso(before), to: iso(before) };
    }
    if (range === "week") return { from: iso(new Date(y, m, now.getDate() - 6)), to: iso(now) };
    if (range === "month") return { from: iso(new Date(y, m, 1)), to: iso(new Date(y, m + 1, 0)) };
    if (range === "last_month") return { from: iso(new Date(y, m - 1, 1)), to: iso(new Date(y, m, 0)) };
    if (range === "year") return { from: `${y}-01-01`, to: `${y}-12-31` };
    return {};
}

export const rangeQuery = (range: string) => new URLSearchParams(rangeDates(range)).toString();
