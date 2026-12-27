"use client";
import { useState, type FormEvent } from "react";
import { useBatches, useItems } from "@/features/items/hooks/useItems";
import { createStockOrder } from "@/features/stock/api";
import { useWarehouses } from "@/features/stock/hooks/useStock";
import { FormPage } from "@/shared/components/FormPage";
import { useAction } from "@/shared/hooks/useAction";
import { useSession } from "@/shared/hooks/useSession";
import { label } from "@/shared/lib/format";
import { homeWarehouse } from "@/shared/lib/warehouse";
import type { StockOrderType } from "@/features/stock/types";

export default function StockOrderForm({ types, onClose }: { types: StockOrderType[]; onClose: () => void }) {
    const { data: items } = useItems();
    const { data: warehouses } = useWarehouses();
    const { data: batches } = useBatches();
    const [type, setType] = useState<StockOrderType>(types[0]);
    const [head, setHead] = useState({ warehouse_id: "", to_warehouse_id: "", reason: "" });
    const [lines, setLines] = useState([{ item_id: "", qty: "", batch_id: "", batch_no: "", expiry_date: "", unit_cost: "" }]);
    const { busy, run } = useAction();
    const { user } = useSession();
    const from = head.warehouse_id || String(homeWarehouse(warehouses ?? [], user.branch_id) ?? "");
    const set = (i: number, patch: object) => setLines(lines.map((l, n) => (n === i ? { ...l, ...patch } : l)));
    const save = async (e: FormEvent) => {
        e.preventDefault();
        const ok = await run(
            () =>
                createStockOrder({
                    type,
                    warehouse_id: Number(from),
                    to_warehouse_id: type === "transfer" ? Number(head.to_warehouse_id) : undefined,
                    reason: head.reason || undefined,
                    lines: lines.map((l) => ({
                        item_id: Number(l.item_id),
                        qty: Number(l.qty),
                        batch_id: l.batch_id ? Number(l.batch_id) : undefined,
                        batch_no: l.batch_no || undefined,
                        expiry_date: l.expiry_date || undefined,
                        unit_cost: l.unit_cost === "" ? undefined : Number(l.unit_cost),
                    })),
                }),
            type === "count" ? "Count saved. Post it to correct stock." : "Stock updated",
        );
        if (ok) onClose();
    };
    return (
        <FormPage title={`New ${type === "opening" ? "opening stock entry" : type}`} onClose={onClose}>
            <form onSubmit={save} className="form">
                {types.length > 1 && (
                    <label className="field">
                        <span>Type</span>
                        <select value={type} onChange={(e) => setType(e.target.value as StockOrderType)}>
                            {types.map((t) => (
                                <option key={t} value={t}>
                                    {label(t)}
                                </option>
                            ))}
                        </select>
                    </label>
                )}
                <label className="field">
                    <span>{type === "transfer" ? "From" : "Warehouse"} *</span>
                    <select value={from} onChange={(e) => setHead({ ...head, warehouse_id: e.target.value })}>
                        {warehouses?.map((w) => (
                            <option key={w.id} value={w.id}>
                                {w.name}
                            </option>
                        ))}
                    </select>
                </label>
                {type === "transfer" && (
                    <label className="field">
                        <span>To *</span>
                        <select
                            required
                            value={head.to_warehouse_id}
                            onChange={(e) => setHead({ ...head, to_warehouse_id: e.target.value })}
                        >
                            <option value="">Choose…</option>
                            {warehouses
                                ?.filter((w) => String(w.id) !== from)
                                .map((w) => (
                                    <option key={w.id} value={w.id}>
                                        {w.name}
                                    </option>
                                ))}
                        </select>
                    </label>
                )}
                <label className="field wide">
                    <span>Reason{type === "adjustment" && " *"}</span>
                    <input
                        required={type === "adjustment"}
                        value={head.reason}
                        onChange={(e) => setHead({ ...head, reason: e.target.value })}
                        placeholder={type === "adjustment" ? "Damaged, found, sample…" : ""}
                    />
                </label>
                {type === "adjustment" && <p className="wide muted">Use a minus quantity to remove stock.</p>}
                {type === "count" && <p className="wide muted">Enter what you counted on the shelf.</p>}
                {lines.map((l, i) => {
                    const item = items?.data.find((x) => String(x.id) === l.item_id);
                    return (
                        <div key={i} className="wide actions">
                            <select
                                required
                                aria-label="Item"
                                style={{ flex: "2 1 200px", width: "auto" }}
                                value={l.item_id}
                                onChange={(e) => set(i, { item_id: e.target.value, batch_id: "" })}
                            >
                                <option value="">Choose item…</option>
                                {items?.data
                                    .filter((x) => !x.is_kit)
                                    .map((x) => (
                                        <option key={x.id} value={x.id}>
                                            {x.name} ({x.sku})
                                        </option>
                                    ))}
                            </select>
                            <input
                                required
                                aria-label="Quantity"
                                type="number"
                                step="any"
                                placeholder="Qty"
                                style={{ width: 90 }}
                                value={l.qty}
                                onChange={(e) => set(i, { qty: e.target.value })}
                            />
                            {item?.track_batch &&
                                (type === "opening" ? (
                                    <>
                                        <input
                                            required
                                            aria-label="Batch number"
                                            placeholder="Batch no"
                                            style={{ width: 110 }}
                                            value={l.batch_no}
                                            onChange={(e) => set(i, { batch_no: e.target.value })}
                                        />
                                        <input
                                            aria-label="Expiry date"
                                            type="date"
                                            style={{ width: 150 }}
                                            value={l.expiry_date}
                                            onChange={(e) => set(i, { expiry_date: e.target.value })}
                                        />
                                    </>
                                ) : (
                                    <select
                                        required
                                        aria-label="Batch"
                                        style={{ width: 140 }}
                                        value={l.batch_id}
                                        onChange={(e) => set(i, { batch_id: e.target.value })}
                                    >
                                        <option value="">Batch…</option>
                                        {batches?.data
                                            .filter((b) => String(b.item_id) === l.item_id)
                                            .map((b) => (
                                                <option key={b.id} value={b.id}>
                                                    {b.batch_no}
                                                </option>
                                            ))}
                                    </select>
                                ))}
                            {type === "opening" && (
                                <input
                                    aria-label="Cost each"
                                    type="number"
                                    step="any"
                                    placeholder="Cost each"
                                    style={{ width: 110 }}
                                    value={l.unit_cost}
                                    onChange={(e) => set(i, { unit_cost: e.target.value })}
                                />
                            )}
                            {lines.length > 1 && (
                                <button type="button" aria-label="Remove line" onClick={() => setLines(lines.filter((_, n) => n !== i))}>
                                    ✕
                                </button>
                            )}
                        </div>
                    );
                })}
                <div className="wide actions">
                    <button
                        type="button"
                        onClick={() =>
                            setLines([...lines, { item_id: "", qty: "", batch_id: "", batch_no: "", expiry_date: "", unit_cost: "" }])
                        }
                    >
                        Add line
                    </button>
                    <button className="primary" disabled={busy || !from}>
                        Save
                    </button>
                </div>
            </form>
        </FormPage>
    );
}
