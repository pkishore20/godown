import { rangeDates } from "@/shared/lib/ranges";

/** Turns the filter panel's choices into the API's query string. */
export function filterQuery(value: Record<string, string>) {
    const { date, from, to, ...rest } = value;
    const dates = date === "custom" ? { from, to } : rangeDates(date);
    return Object.entries({ ...rest, ...dates })
        .filter(([, v]) => v)
        .map(([k, v]) => `&${k}=${encodeURIComponent(v as string)}`)
        .join("");
}
