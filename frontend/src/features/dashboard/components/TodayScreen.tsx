"use client";
import Link from "next/link";
import { useState, type CSSProperties } from "react";
import TrendChart from "@/features/dashboard/components/TrendChart";
import { useInventory } from "@/features/dashboard/hooks/useDashboard";
import { PageHead } from "@/shared/components/PageHead";
import { NoData, State } from "@/shared/components/State";
import { useApi } from "@/shared/hooks/useApi";
import { useSession } from "@/shared/hooks/useSession";
import { day, money, qty } from "@/shared/lib/format";
import { rangeDates } from "@/shared/lib/ranges";

type Figure = { value: number; records: number; series: { date: string; value: number }[] };
type Contact = { id: number; name: string; code: string; due?: number; kind: "Customer" | "Vendor" };

const PERIODS = [
    { value: "today", text: "Today" },
    { value: "yesterday", text: "Last day" },
    { value: "week", text: "Last 7 days" },
    { value: "month", text: "Current month" },
    { value: "last_month", text: "Last month" },
];

/** One figure for the period, or nothing when the role may not see it. */
function useFigure(key: string, period: string, allowed: string[]) {
    const { from, to } = rangeDates(period);
    return useApi<Figure>(allowed.includes(key) ? `dashboard/cards/${key}?from=${from}&to=${to}` : null, { keepPreviousData: true }).data;
}

/** An amount short enough for a day's box: 950, 16.1k, 2.4L, 1.2Cr. */
const short = (v: number) => {
    const [size, unit] = v >= 1e7 ? [1e7, "Cr"] : v >= 1e5 ? [1e5, "L"] : v >= 1e3 ? [1e3, "k"] : [1, ""];
    return `${+(v / size).toFixed(1)}${unit}`;
};

/** Every day of this month with what was sold or bought on it; a switch picks which. */
function SalesCalendar({ allowed }: { allowed: string[] }) {
    const kinds = [
        { key: "sales", text: "Sales" },
        { key: "purchases", text: "Purchase" },
    ].filter((k) => allowed.includes(k.key));
    const [pick, setPick] = useState("sales");
    const kind = kinds.find((k) => k.key === pick) ?? kinds[0];
    const figure = useFigure("sales", "month", allowed);
    const bought = useFigure("purchases", "month", allowed);
    const sales = kind?.key === "purchases" ? bought : figure;
    const today = rangeDates("today").from;
    const month = new Date().toLocaleDateString("en-IN", { month: "long", year: "numeric" });
    if (!kind) return null;
    return (
        <section className="card">
            <header className="panel-head">
                <h2>{kind.text} this month</h2>
                {kinds.length > 1 && (
                    <div className="seg" role="group" aria-label="Show sales or purchase">
                        {kinds.map((k) => (
                            <button
                                key={k.key}
                                type="button"
                                className={k.key === kind.key ? "on" : ""}
                                aria-pressed={k.key === kind.key}
                                onClick={() => setPick(k.key)}
                            >
                                {k.text}
                            </button>
                        ))}
                    </div>
                )}
            </header>
            {!sales ? (
                <State loading />
            ) : (
                <>
                    <div className="month-total">
                        <strong className="mono">{money(sales.value)}</strong>
                        <span className="pill blue">{month}</span>
                    </div>
                    {sales.records === 0 && sales.value === 0 ? (
                        <NoData />
                    ) : (
                        <ol className="calendar">
                            {sales.series.map((s) => (
                                <li
                                    key={s.date}
                                    className={[s.value > 0 && "sold", s.date === today && "today"].filter(Boolean).join(" ")}
                                    title={`${day(s.date)}: ${money(s.value)}`}
                                    aria-label={`${day(s.date)}: ${money(s.value)}`}
                                >
                                    <span>{s.date.slice(8)}</span>
                                    <b>{s.value > 0 ? `₹${short(s.value)}` : "-"}</b>
                                </li>
                            ))}
                        </ol>
                    )}
                </>
            )}
        </section>
    );
}

/** One of a panel's two subjects: its figure and share, a bar, and two figures under it. */
function Block({
    title,
    href,
    value,
    percent,
    note,
    parts,
}: {
    title: string;
    href: string;
    value: string;
    percent: number | null;
    note: string;
    parts: [string, string][];
}) {
    return (
        <div className="block">
            <h3>
                <Link href={href}>{title}</Link>
            </h3>
            <div className="loss-figure">
                <strong>{value}</strong>
                <span className="pill grey" title={note}>
                    {percent === null ? "-%" : `${percent.toFixed(1)}%`}
                </span>
            </div>
            <div className="loss-bar" role="img" aria-label={note}>
                <i style={{ width: `${Math.min(100, percent ?? 0)}%` }} />
            </div>
            <div className="loss-parts">
                {parts.map(([text, amount]) => (
                    <div key={text}>
                        <b>{amount}</b>
                        <small>{text}</small>
                    </div>
                ))}
            </div>
        </div>
    );
}

const count = (f?: Figure) => (f ? qty(f.records) : "-");
const part = (a?: number, b?: number) => (b ? ((a ?? 0) / b) * 100 : null);

/** Damaged and returned products in one panel. */
function Losses({ allowed }: { allowed: string[] }) {
    const [period, setPeriod] = useState("month");
    const damaged = useFigure("damaged", period, allowed);
    const cost = useFigure("damage-value", period, allowed);
    const out = useFigure("stock-out", period, allowed);
    const sales = useFigure("sales", period, allowed);
    const back = useFigure("sales-returns", period, allowed);
    const sentBack = useFigure("purchase-returns", period, allowed);
    const returns = allowed.includes("sales-returns") || allowed.includes("purchase-returns");
    if (!returns && !allowed.includes("damaged")) return null;
    // Nothing damaged or returned in the period, once every figure this role may see has arrived.
    const seen = [allowed.includes("damaged") && damaged, allowed.includes("sales-returns") && back, allowed.includes("purchase-returns") && sentBack].filter(
        (f) => f !== false,
    );
    const nothingLost = seen.every((f) => f && f.records === 0);
    return (
        <section className="card">
            <Head title="Damaged & returned" period={period} onPeriod={setPeriod} />
            {nothingLost ? (
                <NoData />
            ) : (
                <>
                    {allowed.includes("damaged") && (
                        <Block
                            title="Damaged products"
                            href="/stock/transfers"
                            value={damaged ? `${qty(damaged.value)} units` : "-"}
                            percent={part(damaged?.value, out?.value)}
                            note="Share of all units that left stock"
                            parts={[
                                ["Entries", count(damaged)],
                                ...(allowed.includes("damage-value") ? ([["Cost", cost ? money(cost.value) : "-"]] as [string, string][]) : []),
                            ]}
                        />
                    )}
                    {returns && (
                        <Block
                            title="Returned products"
                            href={allowed.includes("sales-returns") ? "/sales/credit_note" : "/purchases/debit_note"}
                            value={back ? money(back.value) : "-"}
                            percent={part(back?.value, sales?.value)}
                            note="Sales returns as a share of sales"
                            parts={[
                                ["From customers", count(back)],
                                ["To vendors", count(sentBack)],
                            ]}
                        />
                    )}
                </>
            )}
        </section>
    );
}

/** Customers and vendors with the most money outstanding. */
function Contacts() {
    const { can } = useSession();
    const list = (type: string, allowed: boolean) => (allowed ? `parties?type=${type}&sort=due&dir=desc&per_page=5` : null);
    const customers = useApi<{ data: Omit<Contact, "kind">[] }>(list("customer", can("sales.view")));
    const vendors = useApi<{ data: Omit<Contact, "kind">[] }>(list("supplier", can("purchases.view")));
    const waiting = (can("sales.view") && !customers.data) || (can("purchases.view") && !vendors.data);
    const rows: Contact[] = [
        ...(customers.data?.data ?? []).map((c) => ({ ...c, kind: "Customer" as const })),
        ...(vendors.data?.data ?? []).map((v) => ({ ...v, kind: "Vendor" as const })),
    ]
        .sort((a, b) => (b.due ?? 0) - (a.due ?? 0))
        .slice(0, 5);
    return (
        <section className="card">
            <header className="panel-head">
                <h2>Contact details</h2>
                <Link href={can("sales.view") ? "/directory/customers" : "/directory/vendors"}>View all</Link>
            </header>
            {waiting ? (
                <State error={customers.error ?? vendors.error} loading />
            ) : !rows.length ? (
                <NoData />
            ) : (
                <ul className="recent">
                    {rows.map((r) => (
                        <li key={r.id}>
                            <span className="avatar" aria-hidden>
                                {r.name.charAt(0)}
                            </span>
                            <Link href={`/directory/${r.kind === "Customer" ? "customers" : "vendors"}/${r.id}`}>
                                {r.name}
                                <small>{r.code}</small>
                            </Link>
                            <b className="mono">{r.due === undefined ? "-" : money(r.due)}</b>
                            <span className={`pill ${r.kind === "Customer" ? "blue" : "black"}`}>{r.kind}</span>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}

function Head({ title, period, onPeriod }: { title: string; period: string; onPeriod: (v: string) => void }) {
    return (
        <header className="panel-head">
            <h2>{title}</h2>
            <select aria-label={`${title} period`} value={period} onChange={(e) => onPeriod(e.target.value)}>
                {PERIODS.map((p) => (
                    <option key={p.value} value={p.value}>
                        {p.text}
                    </option>
                ))}
            </select>
        </header>
    );
}

type Accounts = { collected: number; paid_out: number; expenses: number; receivable: number; payable: number };

/** The accounts, drawn as a bank card: money that moved in the period and what is still outstanding. */
function AccountsCard() {
    const { can, company } = useSession();
    const { from, to } = rangeDates("month");
    const { data, error } = useApi<Accounts>(`accounts/overview?from=${from}&to=${to}`, { keepPreviousData: true });
    // What goes to vendors gives purchase prices away.
    const costs = can("costs.view");
    const parts: [string, number][] = data
        ? [["Collected", data.collected], ...(costs ? ([["Paid to vendors", data.paid_out]] as [string, number][]) : []), ["Expenses", data.expenses]]
        : [];
    const owed: [string, number][] = data ? [["To collect", data.receivable], ...(costs ? ([["To pay", data.payable]] as [string, number][]) : [])] : [];
    const figures = (rows: [string, number][]) => (
        <footer>
            {rows.map(([text, value]) => (
                <div key={text}>
                    <b className="mono">{money(value)}</b>
                    <small>{text}</small>
                </div>
            ))}
        </footer>
    );
    return (
        <section className="atm accounts" aria-label="Accounts">
            <header>
                <div>
                    <h2>Accounts</h2>
                    <small>{company.name}</small>
                </div>
            </header>
            <span className="atm-chip" aria-hidden />
            {!data ? (
                <State error={error} loading />
            ) : [data.collected, data.paid_out, data.expenses, data.receivable, data.payable].every((v) => !v) ? (
                <NoData />
            ) : (
                <>
                    <div>
                        <small>Total money moved this month</small>
                        <strong className="mono">{money(parts.reduce((sum, [, v]) => sum + Math.max(0, v), 0))}</strong>
                    </div>
                    {figures(parts)}
                    {figures(owed)}
                </>
            )}
        </section>
    );
}

/** A year, month by month, of up to two cards. */
function useYear(key: string, year: number, allowed: string[]) {
    const path = `dashboard/cards/${key}?from=${year}-01-01&to=${year}-12-31&by=month`;
    return useApi<Figure>(allowed.includes(key) ? path : null, { keepPreviousData: true }).data;
}

/** Sales and purchases, month by month, as lines. */
function TradeLines({ allowed }: { allowed: string[] }) {
    const [year, setYear] = useState(new Date().getFullYear());
    const sales = useYear("sales", year, allowed);
    const purchases = useYear("purchases", year, allowed);
    const invoices = useYear("invoices", year, allowed);
    const salesOrders = useYear("sales-orders", year, allowed);
    const bills = useYear("bills", year, allowed);
    const orders = useYear("purchase-orders", year, allowed);
    const counted = (f: Figure | undefined, one: string) => f && `${qty(f.records)} ${one}${f.records === 1 ? "" : "s"}`;
    const papers = (first: Figure | undefined, name: string, second: Figure | undefined) =>
        [counted(first, name), counted(second, "order")].filter(Boolean).join(" · ");
    const values = (f?: Figure) => f?.series.map((s) => s.value);
    return (
        <TrendChart
            title="Sales & purchases by month"
            year={year}
            onYear={setYear}
            format={money}
            lines={[
                ...(allowed.includes("sales")
                    ? [{ name: "Sales", tone: "blue" as const, total: sales?.value, values: values(sales), detail: papers(invoices, "invoice", salesOrders) }]
                    : []),
                ...(allowed.includes("purchases")
                    ? [{ name: "Purchases", tone: "black" as const, total: purchases?.value, values: values(purchases), detail: papers(bills, "bill", orders) }]
                    : []),
            ]}
        />
    );
}

function StockLines({ allowed }: { allowed: string[] }) {
    const [year, setYear] = useState(new Date().getFullYear());
    const moved = useYear("stock-in", year, allowed);
    const left = useYear("stock-out", year, allowed);
    const added = useYear("new-items", year, allowed);
    const values = (f?: Figure) => f?.series.map((s) => s.value);
    if (!allowed.includes("stock-in") && !allowed.includes("new-items")) return null;
    return (
        <TrendChart
            title="Stock & items"
            year={year}
            onYear={setYear}
            format={qty}
            // A count of items would be flat beside thousands of units, so it is a figure, not a line.
            note={added ? `${qty(added.value)} new ${added.value === 1 ? "item" : "items"}` : undefined}
            lines={[
                ...(allowed.includes("stock-in") ? [{ name: "Units in", tone: "blue" as const, total: moved?.value, values: values(moved) }] : []),
                ...(allowed.includes("stock-out") ? [{ name: "Units out", tone: "black" as const, total: left?.value, values: values(left) }] : []),
            ]}
        />
    );
}

/** A ring holding a figure and its share of the whole. */
function Bubble({ tone, share, value, text }: { tone: string; share: number; value: string; text: string }) {
    return (
        <div className={`bubble ${tone}`} style={{ "--share": `${share}%` } as CSSProperties}>
            <div>
                <span>{share.toFixed(share % 1 ? 1 : 0)}%</span>
                <b>{value}</b>
                <small>{text}</small>
            </div>
        </div>
    );
}

type Row = [label: string, value: number | undefined, href: string];
type Group = { title: string; tone: string; pill: string; rows: Row[] };

function Overview({ period, onPeriod }: { period: string; onPeriod: (v: string) => void }) {
    const { can, user } = useSession();
    const { data: cards, error } = useApi<{ key: string }[]>("dashboard/cards");
    const allowed = cards?.map((c) => c.key) ?? [];
    const { data: inventory } = useInventory(7, can("stock.analytics"));

    const sales = useFigure("sales", period, allowed);
    const salesOrders = useFigure("sales-orders", period, allowed);
    const quotations = useFigure("quotations", period, allowed);
    const salesReturns = useFigure("sales-returns", period, allowed);
    const purchases = useFigure("purchases", period, allowed);
    const bills = useFigure("bills", period, allowed);
    const orders = useFigure("purchase-orders", period, allowed);
    const receipts = useFigure("goods-receipts", period, allowed);
    const purchaseReturns = useFigure("purchase-returns", period, allowed);
    const moved = useFigure("stock-in", period, allowed);
    const left = useFigure("stock-out", period, allowed);
    const added = useFigure("new-items", period, allowed);

    if (!cards) return <State error={error} loading />;

    const sold = sales?.value ?? 0;
    const bought = purchases?.value ?? 0;
    const returned = salesReturns?.value ?? 0;
    const total = sold + bought + returned;
    const share = (v: number) => (total > 0 ? Math.round((v / total) * 1000) / 10 : 0);
    const shown = (v: number | undefined) => (v === undefined ? "-" : qty(v));
    const periodName = PERIODS.find((p) => p.value === period)!.text;

    const onCard: Row[] = [
        ["Invoices", sales?.records, "/sales/invoice"],
        ["Bills", bills?.records, "/purchases/bill"],
        ["Units in", moved?.value, "/stock"],
        ["Units out", left?.value, "/stock"],
        ["Items", inventory?.items, "/items"],
    ];
    const totals = [
        { title: "Total sales", tone: "blue", value: sales?.records },
        { title: "Total purchases", tone: "black", value: bills?.records },
        { title: "Total items", tone: "grey", value: inventory?.items },
    ];
    const groups: Group[] = [
        {
            title: "Sales",
            tone: "blue",
            pill: `${share(sold)}%`,
            rows: [
                ["Invoices", sales?.records, "/sales/invoice"],
                ["Orders", salesOrders?.records, "/sales/sales_order"],
                ["Quotations", quotations?.records, "/sales/quotation"],
                ["Returns", salesReturns?.records, "/sales/credit_note"],
            ],
        },
        {
            title: "Purchases",
            tone: "black",
            pill: `${share(bought)}%`,
            rows: [
                ["Bills", bills?.records, "/purchases/bill"],
                ["Orders", orders?.records, "/purchases/purchase_order"],
                ["Receipts", receipts?.records, "/purchases/goods_receipt"],
                ["Returns", purchaseReturns?.records, "/purchases/debit_note"],
            ],
        },
        {
            title: "Stock & items",
            tone: "grey",
            pill: shown(inventory?.items),
            rows: [
                ["Units in", moved?.value, "/stock"],
                ["Units out", left?.value, "/stock"],
                ["Total items", inventory?.items, "/items"],
                ["New items", added?.value, "/items"],
            ],
        },
    ];
    const visible = groups.map((g) => ({ ...g, rows: g.rows.filter((r) => r[1] !== undefined) })).filter((g) => g.rows.length);

    return (
        <>
            <div className="hero-row">
                <section className="card hero">
                    <span className="hero-ring" aria-hidden>
                        {user.name.charAt(0)}
                    </span>
                    <div>
                        <small>
                            {purchases ? "Total sales & purchases" : "Total sales"} · {periodName}
                        </small>
                        <strong className="mono">{money(sold + bought)}</strong>
                        <div className="minis">
                            {onCard.slice(0, 4).map(([text, value, href], i) => (
                                <Link key={text} href={href} className={`mini m${i}`}>
                                    <b>{shown(value)}</b>
                                    <small>{text}</small>
                                </Link>
                            ))}
                        </div>
                    </div>
                </section>
                {totals.map((t) => (
                    <section key={t.title} className={`card total ${t.tone}`}>
                        <h2>{t.title}</h2>
                        <strong>{shown(t.value)}</strong>
                    </section>
                ))}
            </div>

            <div className="overview-row">
                {can("accounts.analytics") && <AccountsCard />}
                <section className="card overview">
                    <header className="panel-head">
                        <h2>Sales, purchases &amp; stock overview</h2>
                        <span className="actions">
                            <select aria-label="Overview period" value={period} onChange={(e) => onPeriod(e.target.value)}>
                                {PERIODS.map((p) => (
                                    <option key={p.value} value={p.value}>
                                        {p.text}
                                    </option>
                                ))}
                            </select>
                        </span>
                    </header>
                    {visible.every((g) => g.rows.every((r) => !r[1])) && total === 0 ? (
                        <NoData />
                    ) : (
                        <div className="overview-body">
                            <div className="bubbles">
                                <Bubble tone="all" share={total > 0 ? 100 : 0} value={money(total)} text="Total amount" />
                                <Bubble tone="sold" share={share(sold)} value={money(sold)} text="Sales" />
                                <Bubble tone="bought" share={share(bought)} value={money(bought)} text="Purchases" />
                                <Bubble tone="back" share={share(returned)} value={money(returned)} text="Sales returns" />
                            </div>
                            <div className="groups">
                                {visible.map((g) => (
                                    <section key={g.title}>
                                        <h3>
                                            <span className={`pill ${g.tone}`}>{g.pill}</span>
                                            {g.title}
                                        </h3>
                                        <dl>
                                            {g.rows.map(([text, value, href]) => (
                                                <div key={text}>
                                                    <dt>
                                                        <Link href={href}>{text}</Link>
                                                    </dt>
                                                    <dd className="mono">{shown(value)}</dd>
                                                </div>
                                            ))}
                                        </dl>
                                    </section>
                                ))}
                            </div>
                        </div>
                    )}
                </section>
            </div>

            <div className="trio">
                <Losses allowed={allowed} />
                {(allowed.includes("sales") || allowed.includes("purchases")) && <SalesCalendar allowed={allowed} />}
                {(can("sales.view") || can("purchases.view")) && <Contacts />}
            </div>

            <div className="trends">
                <StockLines allowed={allowed} />
                {(allowed.includes("sales") || allowed.includes("purchases")) && <TradeLines allowed={allowed} />}
            </div>
        </>
    );
}

export default function TodayScreen() {
    const { can } = useSession();
    const [period, setPeriod] = useState("month");
    return (
        <>
            <PageHead title="Dashboard">
                {can("items.create") && (
                    <Link className="button primary" href="/items/new">
                        New item
                    </Link>
                )}
            </PageHead>
            <Overview period={period} onPeriod={setPeriod} />
        </>
    );
}
