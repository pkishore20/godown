"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { createDoc } from "@/features/documents/api";
import BillUpload from "@/features/documents/components/BillUpload";
import ItemPicker, { itemLabel } from "@/features/documents/components/ItemPicker";
import UnitSelect from "@/features/documents/components/UnitSelect";
import { useDoc } from "@/features/documents/hooks/useDocuments";
import { parseBill } from "@/features/documents/lib/parseBill";
import { useBatches, useItems, usePriceLists } from "@/features/items/hooks/useItems";
import { useParties } from "@/features/parties/hooks/useParties";
import { useWarehouses } from "@/features/stock/hooks/useStock";
import { Icon } from "@/shared/components/Icon";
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
    /** What the item box shows: a picked item, or text typed by hand. */
    name: string;
    source_line_id?: number;
    unit: string;
    qty: string;
    price: string;
    discount: string;
    tax_rate: string;
    batch_id: string;
    batch_no: string;
    expiry_date: string;
};
const blank: Line = {
    item_id: "",
    name: "",
    unit: "",
    qty: "1",
    price: "",
    discount: "",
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
    // Opened from a contact's page, that contact is already chosen.
    const forParty = useSearchParams().get("party");
    const uploading = useSearchParams().get("add") === "upload" && type === "bill";
    const { company, user } = useSession();
    const { busy, run } = useAction();

    const { data: items } = useItems();
    const { data: parties } = useParties(meta.party);
    const { data: warehouses } = useWarehouses();
    const { data: batches } = useBatches();
    const { data: source } = useDoc(sourceId, { revalidateOnFocus: false });

    const { data: lists } = usePriceLists(meta.module === "sales");

    const [head, setHead] = useState({ party_id: forParty ?? "", warehouse_id: "", date: today(), due_date: "", party_ref: "", notes: "", place_of_supply: "" });
    const [lines, setLines] = useState<Line[]>([{ ...blank }]);
    const [charges, setCharges] = useState({ shipping: "", round_off: "" });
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
        // Shipping is carried over once: not onto a return, nor onto the second part of an order.
        if (type !== "credit_note" && type !== "debit_note" && source.shipping && source.lines.every((l) => !l.fulfilled_qty))
            setCharges((c) => ({ ...c, shipping: String(source.shipping) }));
        setLines(
            source.lines
                .filter((l) => l.qty > l.fulfilled_qty)
                .map((l) => ({
                    ...blank,
                    item_id: l.item_id ? String(l.item_id) : "",
                    name: l.item ? itemLabel(l.item) : l.description,
                    source_line_id: l.id,
                    unit: l.unit,
                    qty: String(+(l.qty - l.fulfilled_qty).toFixed(3)),
                    price: String(l.price),
                    discount: l.discount_pct ? (((l.qty - l.fulfilled_qty) * l.price * l.discount_pct) / 100).toFixed(2) : "",
                    tax_rate: String(l.tax_rate),
                    batch_id: l.batch_id ? String(l.batch_id) : "",
                })),
        );
    }, [source, type]);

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
                    name: item ? itemLabel(item) : "",
                    qty: q,
                    unit: item?.unit ?? "",
                    price: String(item?.purchase_price ?? ""),
                    tax_rate: String(item?.tax_rate ?? ""),
                };
            }),
        );
    }, [preset, items, byId]);

    const set = (i: number, patch: Partial<Line>) => setLines((l) => l.map((row, n) => (n === i ? { ...row, ...patch } : row)));
    /** Matching an item in the list links it; anything else stays as typed text. */
    const typeItem = (i: number, text: string) => {
        const wanted = text.trim().toLowerCase();
        const item = [...byId.values()].find((it) => [itemLabel(it), it.name, it.sku].some((v) => v.toLowerCase() === wanted));
        const row = lines[i];
        if (!item) {
            // Unlinking an item drops what came from it.
            set(i, { name: text, ...(row.item_id ? { item_id: "", unit: "", price: "", tax_rate: "", batch_id: "", batch_no: "" } : {}) });
            return;
        }
        if (String(item.id) === row.item_id) return set(i, { name: text });
        set(i, {
            name: text,
            item_id: String(item.id),
            unit: item.unit,
            price: String(priceOf(item) ?? ""),
            tax_rate: String(item.tax_rate),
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
                name: itemLabel(item),
                unit: item.unit,
                price: String(priceOf(item)),
                tax_rate: String(item.tax_rate),
            };
            return [...l.filter((r) => r.name), row];
        });
    };

    /** Fills the form from an uploaded bill and says what the user should look at. */
    const fillFrom = (text: string) => {
        const read = parseBill(text, { suppliers: parties?.data ?? [], items: items?.data ?? [], ownGstin: company.gstin ?? null });
        if (!read.party_ref && !read.date && !read.lines.length) return ["Nothing on this file looked like a bill. Enter it by hand."];
        setHead((h) => ({
            ...h,
            party_id: read.party_id || h.party_id,
            party_ref: read.party_ref || h.party_ref,
            date: read.date || h.date,
            due_date: read.due_date || h.due_date,
        }));
        if (read.lines.length)
            setLines(
                read.lines.map((l) => {
                    const item = byId.get(l.item_id);
                    return {
                        ...blank,
                        ...l,
                        name: item ? itemLabel(item) : l.name,
                        unit: item?.unit ?? "",
                        tax_rate: l.tax_rate || String(item?.tax_rate ?? ""),
                    };
                }),
            );
        setCharges({ shipping: read.shipping, round_off: read.round_off });

        const unmatched = read.lines.filter((l) => !l.item_id).length;
        return [
            read.lines.length ? `${read.lines.length} item line(s) filled. Check quantity, rate and tax against the bill.` : "No item lines found. Add them by hand.",
            ...(read.total !== null ? [`Total printed on the bill: ${money(read.total)}. Compare it with the total below.`] : []),
            ...(!read.party_id ? ["Supplier not recognised. Choose one."] : []),
            ...(!read.party_ref ? ["Bill number not found."] : []),
            ...(!read.date ? ["Bill date not found."] : []),
            ...(unmatched ? [`${unmatched} line(s) match no item, so they will not add stock. Pick the item if it should.`] : []),
        ];
    };

    const payable = type === "invoice" || type === "bill";
    const dueLabel = payable ? "Due date" : type === "purchase_order" || type === "sales_order" ? "Expected delivery" : null;
    const partyName = meta.party === "customer" ? "Customer" : "Supplier";
    const gross = lines.reduce((sum, l) => sum + Number(l.qty || 0) * Number(l.price || 0), 0);
    const amount = (l: Line) => Number(l.qty || 0) * Number(l.price || 0) - Number(l.discount || 0);

    // A preview only; the server computes the figures that are saved.
    const totals = lines.reduce((t, l) => ({ taxable: t.taxable + amount(l), tax: t.tax + (amount(l) * Number(l.tax_rate || 0)) / 100 }), { taxable: 0, tax: 0 });
    const beforeRound = totals.taxable + totals.tax + Number(charges.shipping || 0);
    const autoRound = company.settings.round_totals ? Math.round(beforeRound) - beforeRound : 0;
    const total = beforeRound + (charges.round_off === "" ? autoRound : Number(charges.round_off));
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
                    due_date: head.due_date || undefined,
                    party_ref: head.party_ref || undefined,
                    notes: head.notes || undefined,
                    payment_method: type === "invoice" && !head.party_id ? method : undefined,
                    place_of_supply: head.place_of_supply || undefined,
                    shipping: num(charges.shipping),
                    round_off: num(charges.round_off),
                    lines: lines
                        .filter((l) => l.name.trim())
                        .map((l) => ({
                            item_id: num(l.item_id),
                            description: l.item_id ? undefined : l.name.trim(),
                            source_line_id: l.source_line_id,
                            unit: l.unit || undefined,
                            qty: Number(l.qty),
                            price: num(l.price),
                            discount: Number(l.discount || 0),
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
                title={uploading ? "Add bill" : `New ${meta.one.toLowerCase()}`}
                note={source ? `From ${source.number}. Quantities are what is still open.` : undefined}
            />
            {uploading && !source && <BillUpload onText={fillFrom} />}
            <div className="editor">
                <div>
                    <section className="card">
                        <SectionHead icon="M6 3h9l4 4v14H6zM9 12h7M9 16h7" title={`${meta.one} details`} note={`Who it is ${meta.module === "sales" ? "for" : "from"}, and when`} />
                        <div className="form">
                            <label className="field">
                                <span>
                                    {partyName}
                                    {type !== "invoice" && <em> *</em>}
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
                                    <span>
                                        Paid by <em>*</em>
                                    </span>
                                    <select value={method} onChange={(ev) => setMethod(ev.target.value)}>
                                        <option value="cash">Cash</option>
                                        <option value="upi">UPI</option>
                                        <option value="card">Card</option>
                                    </select>
                                </label>
                            )}
                            <label className="field">
                                <span>{meta.one} number</span>
                                <input disabled value="" placeholder="Assigned automatically when saved" />
                            </label>
                            <label className="field">
                                <span>
                                    {meta.one} date <em>*</em>
                                </span>
                                <input type="date" required value={head.date} onChange={(e) => setHead({ ...head, date: e.target.value })} />
                            </label>
                            {dueLabel && (
                                <label className="field">
                                    <span>{dueLabel}</span>
                                    <input type="date" min={head.date} value={head.due_date} onChange={(e) => setHead({ ...head, due_date: e.target.value })} />
                                    {payable && <small>Empty uses the {partyName.toLowerCase()}&apos;s payment terms.</small>}
                                </label>
                            )}
                            <label className="field">
                                <span>
                                    Warehouse <em>*</em>
                                </span>
                                <select required value={head.warehouse_id} onChange={(e) => setHead({ ...head, warehouse_id: e.target.value })}>
                                    {warehouses.map((w) => (
                                        <option key={w.id} value={w.id}>
                                            {w.name}
                                        </option>
                                    ))}
                                </select>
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
                                <span>{type === "bill" ? "Supplier bill number" : "Their reference"}</span>
                                <input value={head.party_ref} maxLength={60} onChange={(e) => setHead({ ...head, party_ref: e.target.value })} />
                            </label>
                        </div>
                    </section>

                    <section className="card">
                        <SectionHead
                            icon="M3 4h2l2.5 11h10L20 7H6M9 20h.01M17 20h.01"
                            title="Items & pricing"
                            note="Amounts here are estimates. Every total is worked out again on the server when you save."
                        />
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
                        <div className="lines-box">
                            <div className="lines-scroll">
                                <table className="lines">
                                    <thead>
                                        <tr>
                                            <th>
                                                Item details <em>*</em>
                                            </th>
                                            <th>
                                                Quantity <em>*</em>
                                            </th>
                                            <th>
                                                Rate (₹) <em>*</em>
                                            </th>
                                            <th>Discount (₹)</th>
                                            <th>Tax</th>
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
                                            const newBatch = item?.track_batch && !l.batch_id && ((inbound && !source) || (type === "goods_receipt" && !!source));
                                            return (
                                                <tr key={i}>
                                                    <td>
                                                        <ItemPicker
                                                            items={items.data}
                                                            value={l.name}
                                                            linked={!!item}
                                                            disabled={!!source}
                                                            onChange={(text) => typeItem(i, text)}
                                                        />
                                                        {!item && l.name.trim() && <small className="muted">Typed entry: stock does not change</small>}
                                                        {item?.track_batch && !(inbound && !source) && (
                                                            <select
                                                                aria-label="Batch"
                                                                value={l.batch_id}
                                                                required={!inbound}
                                                                onChange={(e) => set(i, { batch_id: e.target.value })}
                                                            >
                                                                <option value="">Choose a batch…</option>
                                                                {own.map((b) => (
                                                                    <option key={b.id} value={b.id}>
                                                                        {b.batch_no} ({b.on_hand})
                                                                    </option>
                                                                ))}
                                                            </select>
                                                        )}
                                                        {newBatch && (
                                                            <>
                                                                <input
                                                                    aria-label="Batch number"
                                                                    placeholder="New batch no"
                                                                    required={!source}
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
                                                    <td data-label="Quantity">
                                                        <input
                                                            aria-label="Quantity"
                                                            type="number"
                                                            step="any"
                                                            min="0.001"
                                                            required
                                                            value={l.qty}
                                                            onChange={(e) => set(i, { qty: e.target.value })}
                                                        />
                                                        {item && (
                                                            <UnitSelect
                                                                item={item}
                                                                fallback={[item.unit]}
                                                                value={l.unit}
                                                                disabled={!!source}
                                                                onChange={(unit, factor) => set(i, { unit, price: String(+((priceOf(item) ?? 0) * factor).toFixed(2)) })}
                                                            />
                                                        )}
                                                    </td>
                                                    <td data-label="Rate (₹)">
                                                        <input
                                                            aria-label="Rate"
                                                            type="number"
                                                            step="any"
                                                            min="0"
                                                            required={!item}
                                                            value={l.price}
                                                            onChange={(e) => set(i, { price: e.target.value })}
                                                        />
                                                    </td>
                                                    <td data-label="Discount (₹)">
                                                        <input
                                                            aria-label="Discount in rupees"
                                                            type="number"
                                                            step="0.01"
                                                            min="0"
                                                            placeholder="0"
                                                            value={l.discount}
                                                            onChange={(e) => set(i, { discount: e.target.value })}
                                                        />
                                                    </td>
                                                    <td data-label="Tax">
                                                        <span className="suffix">
                                                            <input
                                                                aria-label="Tax percent"
                                                                type="number"
                                                                step="any"
                                                                min="0"
                                                                max="50"
                                                                placeholder="0"
                                                                value={l.tax_rate}
                                                                onChange={(e) => set(i, { tax_rate: e.target.value })}
                                                            />
                                                            %
                                                        </span>
                                                    </td>
                                                    <td data-label="Amount" className="num">
                                                        {money(amount(l))}
                                                    </td>
                                                    <td>
                                                        <button
                                                            type="button"
                                                            className="soft-bad"
                                                            aria-label="Remove line"
                                                            disabled={lines.length === 1}
                                                            onClick={() => setLines(lines.filter((_, n) => n !== i))}
                                                        >
                                                            <Icon d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6" />
                                                        </button>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                            <footer>
                                {!source ? (
                                    <button type="button" className="soft" onClick={() => setLines([...lines, { ...blank }])}>
                                        + Add item
                                    </button>
                                ) : (
                                    <span />
                                )}
                                <small>
                                    {lines.length} {lines.length === 1 ? "item" : "items"}
                                </small>
                            </footer>
                        </div>
                    </section>
                </div>

                <div>
                    <section className="card">
                        <SectionHead icon="M5 4h14v16H5zM8 9h8M8 13h8M8 17h5" title="Notes" note={`Printed on the ${meta.one.toLowerCase()}`} />
                        <label className="field">
                            <span className="sr-only">Notes</span>
                            <textarea
                                rows={4}
                                maxLength={1000}
                                placeholder={`Add notes or terms for the ${partyName.toLowerCase()}`}
                                value={head.notes}
                                onChange={(e) => setHead({ ...head, notes: e.target.value })}
                            />
                            <small className="count">{head.notes.length}/1000</small>
                        </label>
                    </section>

                    <section className="card summary">
                        <SectionHead icon="M6 3h12v18H6zM9 7h6M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01" title={`${meta.one} summary`} note="Estimated" />
                        <div>
                            <span>Sub total</span>
                            <span className="mono">{money(gross)}</span>
                        </div>
                        <div>
                            <span>Discount</span>
                            <span className="mono bad">{money(gross - totals.taxable)}</span>
                        </div>
                        <div>
                            <span>{place === company.state_code ? "Tax (CGST + SGST)" : "Tax (IGST)"}</span>
                            <span className="mono">{money(totals.tax)}</span>
                        </div>
                        <label className="charge">
                            <span>Shipping Charges</span>
                            <input
                                type="number"
                                step="0.01"
                                min="0"
                                placeholder="0"
                                value={charges.shipping}
                                onChange={(e) => setCharges({ ...charges, shipping: e.target.value })}
                            />
                        </label>
                        <label className="charge">
                            <span>
                                Round Off
                                <small>between -1 and 1</small>
                            </span>
                            <input
                                type="number"
                                step="0.01"
                                min="-1"
                                max="1"
                                placeholder={autoRound.toFixed(2)}
                                value={charges.round_off}
                                onChange={(e) => setCharges({ ...charges, round_off: e.target.value })}
                            />
                        </label>
                        <div className="grand">
                            <span>Total</span>
                            <span className="mono">{money(total)}</span>
                        </div>
                    </section>
                </div>
            </div>
            <div className="save-bar">
                <button className="primary" disabled={busy}>
                    <Icon d="M5 3h11l3 3v15H5zM8 3v6h7M8 21v-7h8v7" />
                    {busy ? "Saving…" : "Save"}
                </button>
                <button type="button" className="soft-bad" onClick={() => router.back()}>
                    ✕ Cancel
                </button>
            </div>
        </form>
    );
}

function SectionHead({ icon, title, note }: { icon: string; title: string; note: string }) {
    return (
        <header className="section-head">
            <span aria-hidden>
                <Icon d={icon} />
            </span>
            <div>
                <h2>{title}</h2>
                <small>{note}</small>
            </div>
        </header>
    );
}
