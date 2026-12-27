/** Picks the fields of a supplier's bill out of its text. A best guess, which the user checks before saving. */

export type BillLine = { name: string; item_id: string; qty: string; price: string; discount: string; tax_rate: string };

export type ReadBill = {
    party_id: string;
    party_ref: string;
    date: string;
    due_date: string;
    lines: BillLine[];
    shipping: string;
    round_off: string;
    /** The grand total printed on the bill, to compare with what the lines add up to. */
    total: number | null;
};

type Known = {
    suppliers: { id: number; name: string; gstin: string | null }[];
    items: { id: number; name: string; sku: string }[];
    ownGstin: string | null;
};

const GSTIN = /\b\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9]\b/g;
const DATE = String.raw`(\d{4}-\d{2}-\d{2}|\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4}|\d{1,2}[\s\-]*(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[\s\-,]*\d{2,4})`;
const AMOUNT = /-?\d[\d,]*(?:\.\d+)?/g;
const TAX_RATES = [0, 0.1, 0.25, 3, 5, 12, 18, 28, 40];
const SUMMARY = /^\W*(sub\s*-?\s*total|total|grand|taxable|cgst|sgst|igst|amount in words|round|freight|shipping|bank|terms|notes?\b)/i;

const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");
const num = (s: string) => Number(s.replace(/,/g, ""));

/** Indian bills write the day first. */
function isoDate(text: string): string {
    let y: number, m: number, d: number;
    const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    const slashed = text.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/);
    const named = text.match(/^(\d{1,2})[\s\-]*([a-z]{3})[a-z]*[\s\-,]*(\d{2,4})$/i);
    if (iso) [y, m, d] = [+iso[1], +iso[2], +iso[3]];
    else if (slashed) [d, m, y] = [+slashed[1], +slashed[2], +slashed[3]];
    else if (named) [d, m, y] = [+named[1], "janfebmaraprmayjunjulaugsepoctnovdec".indexOf(named[2].toLowerCase()) / 3 + 1, +named[3]];
    else return "";
    if (y < 100) y += 2000;
    const date = new Date(Date.UTC(y, m - 1, d));
    return date.getUTCMonth() === m - 1 && date.getUTCDate() === d ? date.toISOString().slice(0, 10) : "";
}

/** The last amount on the first line carrying this label. */
function amountAfter(lines: string[], label: RegExp): number | null {
    const line = lines.find((l) => label.test(l));
    const found = line?.replace(label, "").match(AMOUNT);
    return found ? num(found[found.length - 1]) : null;
}

const UNIT = /^(nos?|pcs?|pieces?|units?|kgs?|gms?|g|ltrs?|l|ml|mtrs?|m|ft|sqft|box(es)?|bags?|sets?|rolls?|pkts?|pairs?|dozen|bundles?|each|inr)\.?$/i;
const isNumber = (t: string) => /^-?\d[\d,]*(\.\d+)?%?$/.test(t);

/** How many words at the start of a row are this item's name, or 0. Spaces the scanner lost do not matter. */
function wordsOf(tokens: string[], name: string): number {
    const wanted = plain(name);
    let read = "";
    for (let i = 0; wanted.length > 2 && i < tokens.length; i++) {
        read += plain(tokens[i]);
        if (read === wanted) return i + 1;
        if (!wanted.startsWith(read)) break;
    }
    return 0;
}

/** One row of the item table: words, then quantity, rate and amount somewhere after them. */
function readRow(row: string, items: Known["items"]): BillLine | null {
    const text = row.replace(/[₹|]|\bRs\.?/g, " ").replace(/^\s*\d{1,3}[.)]?\s+(?=[A-Za-z])/, "");
    let tax = 0;
    const percents: number[] = [];
    const tokens = text.split(/\s+/).filter(Boolean);
    const tail = (from: number) => tokens.slice(from).every((x) => isNumber(x) || UNIT.test(x) || /^\(.*\)$/.test(x));

    // An item already on file settles where the name ends.
    const item = [...items].sort((a, b) => b.name.length - a.name.length).find((i) => wordsOf(tokens, i.name) || wordsOf(tokens, i.sku));
    let at = item ? wordsOf(tokens, item.name) || wordsOf(tokens, item.sku) : -1;
    if (at < 0) {
        // Otherwise it ends at the HSN code, or where only numbers and units are left.
        at = tokens.findIndex((t, i) => i > 0 && /^\d{4,8}$/.test(t) && tail(i));
        if (at < 0) at = tokens.findIndex((t, i) => i > 0 && isNumber(t) && tail(i));
    }
    if (at <= 0) return null;
    const name = item ? item.name : tokens.slice(0, at).join(" ");
    if (!/[a-z]{2}/i.test(name)) return null;

    const numbers: number[] = [];
    for (const t of tokens.slice(at).filter(isNumber)) {
        if (t.endsWith("%")) percents.push(num(t.slice(0, -1)));
        // A long whole number in front is the HSN code.
        else if (!(numbers.length === 0 && /^\d{4,8}$/.test(t))) numbers.push(num(t));
    }
    if (numbers.length < 2) return null;

    // Find the quantity and rate that multiply to an amount further along.
    let qty = numbers[0];
    let price = numbers[1];
    let discount = 0;
    search: for (let i = 0; i < numbers.length - 2; i++) {
        for (let j = i + 1; j < numbers.length - 1; j++) {
            for (let k = j + 1; k < numbers.length; k++) {
                const gross = numbers[i] * numbers[j];
                const rates = percents.length ? [percents.reduce((a, b) => a + b, 0)] : TAX_RATES;
                const off = k - j > 1 && !TAX_RATES.includes(numbers[j + 1]) ? numbers[j + 1] : 0;
                const fits = (v: number) => Math.abs(v - numbers[k]) <= Math.max(1, numbers[k] * 0.005);
                if (fits(gross) || rates.some((r) => fits(gross * (1 + r / 100))) || (off && fits(gross - off))) {
                    [qty, price] = [numbers[i], numbers[j]];
                    if (off && fits(gross - off)) discount = off;
                    tax = numbers.slice(j + 1, k).find((n) => n !== off && TAX_RATES.includes(n)) ?? 0;
                    break search;
                }
            }
        }
    }
    if (percents.length) tax = percents.reduce((a, b) => a + b, 0);
    if (qty <= 0 || price < 0) return null;
    return { item_id: item ? String(item.id) : "", name: name.slice(0, 255), qty: String(qty), price: String(price), discount: discount ? String(discount) : "", tax_rate: tax && tax <= 50 ? String(tax) : "" };
}

export function parseBill(text: string, known: Known): ReadBill {
    const lines = text.split("\n").map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean);
    const all = lines.join("\n");
    const first = (pattern: RegExp) => all.match(pattern)?.[1] ?? "";

    const gstins = (all.toUpperCase().match(GSTIN) ?? []).filter((g) => g !== known.ownGstin);
    const supplier =
        known.suppliers.find((s) => s.gstin && gstins.includes(s.gstin)) ??
        [...known.suppliers].sort((a, b) => b.name.length - a.name.length).find((s) => plain(s.name).length > 2 && plain(all).includes(plain(s.name)));

    const header = lines.findIndex((l) => /(description|item|particular|product)/i.test(l) && /(qty|quantity|rate|price|amount)/i.test(l));
    const rows: BillLine[] = [];
    for (const line of lines.slice(header + 1)) {
        if (SUMMARY.test(line)) {
            if (rows.length) break;
            continue;
        }
        // Without a table heading, only rows whose figures carry paise are trusted.
        if (header < 0 && !/\d\.\d{2}\b/.test(line)) continue;
        const row = readRow(line, known.items);
        if (row) rows.push(row);
    }

    const round = amountAfter(lines, /round(ed|ing)?[\s-]*off/i);
    const shipping = amountAfter(lines, /^\W*(shipping|freight|delivery|transport)( charges?)?/i);
    const due = first(new RegExp(String.raw`due\s*date\s*[:\-]?\s*${DATE}`, "i"));
    const dated = first(new RegExp(String.raw`(?:invoice|bill)\s*date\s*[:\-]?\s*${DATE}`, "i")) || first(new RegExp(String.raw`(?<!due\s)date[d]?\s*[:\-]?\s*${DATE}`, "i"));

    return {
        party_id: supplier ? String(supplier.id) : "",
        party_ref: first(/(?:invoice|bill)[ \t]*(?:no\b\.?|number\b|#)[ \t]*[:\-#]?[ \t]*([A-Z0-9][A-Z0-9\/\-]*\d[A-Z0-9\/\-]*)/i).slice(0, 60),
        date: isoDate(dated),
        due_date: isoDate(due),
        lines: rows.slice(0, 200),
        shipping: shipping && shipping > 0 ? String(shipping) : "",
        round_off: round !== null && Math.abs(round) <= 1 && round !== 0 ? String(round) : "",
        total: amountAfter(lines, /^\W*(grand total|total amount|net (amount|payable)|amount payable|total)\b/i),
    };
}
