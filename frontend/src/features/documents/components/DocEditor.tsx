"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { createDoc } from "@/features/documents/api";
import UnitSelect from "@/features/documents/components/UnitSelect";
import { useDoc } from "@/features/documents/hooks/useDocuments";
import { useBatches, useItems, usePriceLists } from "@/features/items/hooks/useItems";
import { useParties } from "@/features/parties/hooks/useParties";
import { useWarehouses } from "@/features/stock/hooks/useStock";
import { PageHead } from "@/shared/components/PageHead";
import { State } from "@/shared/components/State";
import { DOCS, docPath } from "@/shared/constants/documents";
import { STATES } from "@/shared/constants/states";
import { useAction } from "@/shared/hooks/useAction";
import { useSession } from "@/shared/hooks/useSession";
import { money, today } from "@/shared/lib/format";
import { homeWarehouse } from "@/shared/lib/warehouse";
import type { Item } from "@/features/items/types";
import type { DocType } from "@/shared/types";

type Line = {
    item_id: string;
    source_line_id?: number;
    unit: string;
    qty: string;
    price: string;
    discount_pct: string;
    tax_rate: string;
    batch_id: string;
    batch_no: string;
    expiry_date: string;
};
const blank: Line = {
    item_id: "",
    unit: "",
    qty: "1",
    price: "",
    discount_pct: "",
    tax_rate: "",
    batch_id: "",
    batch_no: "",
    expiry_date: "",
};

export default function DocEditor({ type }: { type: DocType }) {
    const meta = DOCS[type];
    const router = useRouter();
    const sourceId = useSearchParams().get("source");
    const preset = useSearchParams().get("items");
    const { company, user } = useSession();
    const { busy, run } = useAction();

    const { data: items } = useItems();
    const { data: parties } = useParties(meta.party);
    const { data: warehouses } = useWarehouses();
    const { data: batches } = useBatches();
    const { data: source } = useDoc(sourceId, { revalidateOnFocus: false });

    const { data: lists } = usePriceLists(meta.module === "sales");

    const [head, setHead] = useState({ party_id: "", warehouse_id: "", date: today(), party_ref: "", notes: "", place_of_supply: "" });
    const [lines, setLines] = useState<Line[]>([{ ...blank }]);
    const [code, setCode] = useState("");
    const [method, setMethod] = useState("cash");
    const inbound = type === "goods_receipt" || type === "credit_note" || (type === "bill" && source?.type !== "goods_receipt");

    useEffect(() => {
        if (warehouses?.length && !head.warehouse_id)
            setHead((h) => ({ ...h, warehouse_id: String(homeWarehouse(warehouses, user.branch_id)) }));
    }, [warehouses, head.warehouse_id, user.branch_id]);

    useEffect(() => {
        if (!source) return;
        setHead((h) => ({
            ...h,
            party_id: String(source.party_id ?? ""),
            warehouse_id: String(source.warehouse_id),
            place_of_supply: source.place_of_supply,
        }));
        setLines(
            source.lines
                .filter((l) => l.qty > l.fulfilled_qty)
                .map((l) => ({
                    ...blank,
                    item_id: String(l.item_id),
                    source_line_id: l.id,
                    unit: l.unit,
                    qty: String(+(l.qty - l.fulfilled_qty).toFixed(3)),
                    price: String(l.price),
                    discount_pct: String(l.discount_pct),
                    tax_rate: String(l.tax_rate),
                    batch_id: l.batch_id ? String(l.batch_id) : "",
                })),
        );
    }, [source]);

    const byId = useMemo(() => new Map<string, Item>((items?.data ?? []).map((i) => [String(i.id), i])), [items]);
    const party = parties?.data.find((p) => String(p.id) === head.party_id);

    /** What one base unit costs this party: their price list, else the item's own price. */
    const priceOf = (item?: Item, partyId = head.party_id) => {
        if (meta.module !== "sales") return item?.purchase_price;
        const list = parties?.data.find((p) => String(p.id) === partyId)?.price_list_id;
        return lists?.find((l) => l.id === list)?.prices.find((p) => p.item_id === item?.id)?.price ?? item?.sale_price;
    };

    // Pre-filled from the reorder list (?items=id:qty,id:qty), once, so a refetch never undoes edits.
    const prefilled = useRef(false);
    useEffect(() => {
        if (!preset || !items || prefilled.current) return;
        prefilled.current = true;
        setLines(
            preset.split(",").map((pair) => {
                const [id, q] = pair.split(":");
                const item = byId.get(id);
                return {
                    ...blank,
                    item_id: id,
                    qty: q,
                    unit: item?.unit ?? "",
                    price: String(item?.purchase_price ?? ""),
                    tax_rate: String(item?.tax_rate ?? ""),
                };
            }),
        );
    }, [preset, items, byId]);

    const set = (i: number, patch: Partial<Line>) => setLines((l) => l.map((row, n) => (n === i ? { ...row, ...patch } : row)));
    const pick = (i: number, id: string) => {
        const item = byId.get(id);
        set(i, {
            item_id: id,
            unit: item?.unit ?? "",
            price: String(priceOf(item) ?? ""),
            tax_rate: String(item?.tax_rate ?? ""),
            batch_id: "",
            source_line_id: undefined,
        });
    };
    const chooseParty = (party_id: string) => {
        setHead({ ...head, party_id });
        if (meta.module !== "sales" || source) return;
        setLines((l) =>
            l.map((row) => {
                const item = byId.get(row.item_id);
                // Only rows still at the previous party's price move; typed prices stay.
                return item && row.unit === item.unit && Number(row.price) === Number(priceOf(item))
                    ? { ...row, price: String(priceOf(item, party_id)) }
                    : row;
            }),
        );
    };
    const scan = (e: FormEvent) => {
        e.preventDefault();
        const item = [...byId.values()].find((i) => i.barcode === code.trim() || i.sku.toLowerCase() === code.trim().toLowerCase());
        if (!item) return;
        setCode("");
        setLines((l) => {
            const at = l.findIndex((r) => r.item_id === String(item.id));
            if (at >= 0) return l.map((r, n) => (n === at ? { ...r, qty: String(Number(r.qty) + 1) } : r));
            const row = {
                ...blank,
                item_id: String(item.id),
                unit: item.unit,
                price: String(priceOf(item)),
                tax_rate: String(item.tax_rate),
            };
            return [...l.filter((r) => r.item_id), row];
        });
    };

    // A preview only; the server computes the figures that are saved.
    const totals = lines.reduce(
        (t, l) => {
            const taxable = Number(l.qty || 0) * Number(l.price || 0) * (1 - Number(l.discount_pct || 0) / 100);
            return { taxable: t.taxable + taxable, tax: t.tax + (taxable * Number(l.tax_rate || 0)) / 100 };
        },
        { taxable: 0, tax: 0 },
    );
    const total = company.settings.round_totals ? Math.round(totals.taxable + totals.tax) : totals.taxable + totals.tax;
    const place = head.place_of_supply || party?.state_code || company.state_code;

    const save = async (e: FormEvent) => {
        e.preventDefault();
        const num = (v: string) => (v === "" ? undefined : Number(v));
        const doc = await run(
            () =>
                createDoc({
                    type,
                    source_id: sourceId ? Number(sourceId) : undefined,
                    warehouse_id: Number(head.warehouse_id),
                    party_id: num(head.party_id),
                    date: head.date,
                    party_ref: head.party_ref || undefined,
                    notes: head.notes || undefined,
                    payment_method: type === "invoice" && !head.party_id ? method : undefined,
                    place_of_supply: head.place_of_supply || undefined,
                    lines: lines
                        .filter((l) => l.item_id)
                        .map((l) => ({
                            item_id: Number(l.item_id),
                            source_line_id: l.source_line_id,
                            unit: l.unit || undefined,
                            qty: Number(l.qty),
                            price: num(l.price),
                            discount_pct: num(l.discount_pct),
                            tax_rate: num(l.tax_rate),
                            batch_id: num(l.batch_id),
                            batch_no: l.batch_no || undefined,
                            expiry_date: l.expiry_date || undefined,
                        })),
                }),
            `${meta.one} saved`,
        );
        if (doc?.id) router.replace(docPath(type, doc.id));
    };

    if (!items || !parties || !warehouses || (sourceId && !source)) return <State loading />;

    return (
        <form onSubmit={save}>
            <PageHead
                title={`New ${meta.one.toLowerCase()}`}
                note={source ? `From ${source.number}. Quantities are what is still open.` : undefined}
            >
                <button className="primary" disabled={busy}>
                    {busy ? "Saving…" : `Save ${meta.one.toLowerCase()}`}
                </button>
            </PageHead>
            <div className="card form">
                <label className="field">
                    <span>
                        {meta.party === "customer" ? "Customer" : "Supplier"}
                        {type !== "invoice" && " *"}
                    </span>
                    <select
                        value={head.party_id}
                        required={type !== "invoice" && !(type === "credit_note" && source && !source.party_id)}
                        disabled={!!source?.party_id}
                        onChange={(e) => chooseParty(e.target.value)}
                    >
                        <option value="">{type === "invoice" ? "Walk-in customer" : "Choose…"}</option>
                        {parties.data.map((p) => (
                            <option key={p.id} value={p.id}>
                                {p.name}
                            </option>
                        ))}
                    </select>
                </label>
                {type === "invoice" && !head.party_id && (
                    <label className="field">
                        <span>Paid by *</span>
                        <select value={method} onChange={(ev) => setMethod(ev.target.value)}>
                            <option value="cash">Cash</option>
                            <option value="upi">UPI</option>
                            <option value="card">Card</option>
                        </select>
                    </label>
                )}
                <label className="field">
                    <span>Warehouse *</span>
                    <select required value={head.warehouse_id} onChange={(e) => setHead({ ...head, warehouse_id: e.target.value })}>
                        {warehouses.map((w) => (
                            <option key={w.id} value={w.id}>
                                {w.name}
                            </option>
                        ))}
                    </select>
                </label>
                <label className="field">
                    <span>Date *</span>
                    <input type="date" required value={head.date} onChange={(e) => setHead({ ...head, date: e.target.value })} />
                </label>
                <label className="field">
                    <span>Place of supply</span>
                    <select value={place} onChange={(e) => setHead({ ...head, place_of_supply: e.target.value })}>
                        {STATES.map(([c, n]) => (
                            <option key={c} value={c}>
                                {n}
                            </option>
                        ))}
                    </select>
                </label>
                <label className="field">
                    <span>Their reference</span>
                    <input value={head.party_ref} maxLength={60} onChange={(e) => setHead({ ...head, party_ref: e.target.value })} />
                </label>
            </div>

            <div className="card">
                {!source && (
                    <input
                        className="search"
                        placeholder="Scan a barcode or type a code, then Enter"
                        aria-label="Scan item"
                        value={code}
                        onChange={(e) => setCode(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && scan(e)}
                    />
                )}
                <table className="lines">
                    <thead>
                        <tr>
                            <th>Item</th>
                            <th>Batch</th>
                            <th>Unit</th>
                            <th>Qty</th>
                            <th>Price</th>
                            <th>Disc %</th>
                            <th>GST %</th>
                            <th className="num">Amount</th>
                            <th>
                                <span className="sr-only">Remove</span>
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {lines.map((l, i) => {
                            const item = byId.get(l.item_id);
                            const own = (batches?.data ?? []).filter((b) => String(b.item_id) === l.item_id);
                            const units = item ? [item.unit] : [];
                            return (
                                <tr key={i}>
                                    <td>
                                        <select
                                            required
                                            aria-label="Item"
                                            value={l.item_id}
                                            disabled={!!source}
                                            onChange={(e) => pick(i, e.target.value)}
                                        >
                                            <option value="">Choose item…</option>
                                            {items.data.map((it) => (
                                                <option key={it.id} value={it.id}>
                                                    {it.name} ({it.sku}) · {it.on_hand} {it.unit}
                                                </option>
                                            ))}
                                        </select>
                                    </td>
                                    <td data-label="Batch">
                                        {!item?.track_batch ? (
                                            <span className="muted">-</span>
                                        ) : inbound && !source ? (
                                            <>
                                                <input
                                                    aria-label="Batch number"
                                                    placeholder="Batch no"
                                                    required={!l.batch_id}
                                                    value={l.batch_no}
                                                    onChange={(e) => set(i, { batch_no: e.target.value })}
                                                />
                                                <input
                                                    aria-label="Expiry date"
                                                    type="date"
                                                    value={l.expiry_date}
                                                    onChange={(e) => set(i, { expiry_date: e.target.value })}
                                                />
                                            </>
                                        ) : (
                                            <select
                                                aria-label="Batch"
                                                value={l.batch_id}
                                                required={!inbound}
                                                onChange={(e) => set(i, { batch_id: e.target.value })}
                                            >
                                                <option value="">Choose…</option>
                                                {own.map((b) => (
                                                    <option key={b.id} value={b.id}>
                                                        {b.batch_no} ({b.on_hand})
                                                    </option>
                                                ))}
                                            </select>
                                        )}
                                        {item?.track_batch && type === "goods_receipt" && source && !l.batch_id && (
                                            <>
                                                <input
                                                    aria-label="Batch number"
                                                    placeholder="New batch no"
                                                    value={l.batch_no}
                                                    onChange={(e) => set(i, { batch_no: e.target.value })}
                                                />
                                                <input
                                                    aria-label="Expiry date"
                                                    type="date"
                                                    value={l.expiry_date}
                                                    onChange={(e) => set(i, { expiry_date: e.target.value })}
                                                />
                                            </>
                                        )}
                                    </td>
                                    <td data-label="Unit">
                                        <UnitSelect
                                            item={item}
                                            fallback={units}
                                            value={l.unit}
                                            disabled={!!source}
                                            onChange={(unit, factor) =>
                                                set(i, { unit, price: String(+((priceOf(item) ?? 0) * factor).toFixed(2)) })
                                            }
                                        />
                                    </td>
                                    <td data-label="Qty">
                                        <input
                                            aria-label="Quantity"
                                            type="number"
                                            step="any"
                                            min="0.001"
                                            required
                                            value={l.qty}
                                            onChange={(e) => set(i, { qty: e.target.value })}
                                        />
                                    </td>
                                    <td data-label="Price">
                                        <input
                                            aria-label="Price"
                                            type="number"
                                            step="any"
                                            min="0"
                                            value={l.price}
                                            onChange={(e) => set(i, { price: e.target.value })}
                                        />
                                    </td>
                                    <td data-label="Discount %">
                                        <input
                                            aria-label="Discount percent"
                                            type="number"
                                            step="any"
                                            min="0"
                                            max="100"
                                            value={l.discount_pct}
                                            onChange={(e) => set(i, { discount_pct: e.target.value })}
                                        />
                                    </td>
                                    <td data-label="GST %">
                                        <input
                                            aria-label="GST percent"
                                            type="number"
                                            step="any"
                                            min="0"
                                            value={l.tax_rate}
                                            onChange={(e) => set(i, { tax_rate: e.target.value })}
                                        />
                                    </td>
                                    <td data-label="Amount" className="num">
                                        {money(Number(l.qty || 0) * Number(l.price || 0) * (1 - Number(l.discount_pct || 0) / 100))}
                                    </td>
                                    <td>
                                        <button
                                            type="button"
                                            aria-label="Remove line"
                                            disabled={lines.length === 1}
                                            onClick={() => setLines(lines.filter((_, n) => n !== i))}
                                        >
                                            ✕
                                        </button>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
                {!source && (
                    <button type="button" onClick={() => setLines([...lines, { ...blank }])}>
                        Add line
                    </button>
                )}
                <div className="totals">
                    <div>
                        <span>Taxable</span>
                        <span className="mono">{money(totals.taxable)}</span>
                    </div>
                    <div>
                        <span>{place === company.state_code ? "CGST + SGST" : "IGST"}</span>
                        <span className="mono">{money(totals.tax)}</span>
                    </div>
                    <div>
                        <span>Total</span>
                        <span>{money(total)}</span>
                    </div>
                </div>
            </div>
            <div className="card">
                <label className="field">
                    <span>Notes</span>
                    <textarea rows={2} maxLength={1000} value={head.notes} onChange={(e) => setHead({ ...head, notes: e.target.value })} />
                </label>
            </div>
        </form>
    );
}
