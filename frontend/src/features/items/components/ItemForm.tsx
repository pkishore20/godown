"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { saveItem } from "@/features/items/api";
import { useItems } from "@/features/items/hooks/useItems";
import { Form, type Field } from "@/shared/components/Form";

const FIELDS: Field[] = [
    { name: "name", label: "Item name", required: true, wide: true },
    { name: "sku", label: "Code (SKU)", required: true },
    { name: "barcode", label: "Barcode" },
    { name: "category", label: "Category" },
    { name: "unit", label: "Base unit", required: true, hint: "pcs, kg, bag, roll" },
    { name: "hsn", label: "HSN code" },
    { name: "tax_rate", label: "GST %", type: "number", required: true },
    { name: "sale_price", label: "Sale price (before tax)", type: "number", required: true },
    { name: "purchase_price", label: "Purchase price", type: "number", required: true },
    { name: "reorder_level", label: "Reorder when stock reaches", type: "number" },
    { name: "reorder_qty", label: "Usual order quantity", type: "number" },
    { name: "track_batch", label: "Track batches and expiry", type: "checkbox" },
    { name: "is_kit", label: "This is a kit of other items", type: "checkbox" },
    { name: "is_active", label: "Active", type: "checkbox" },
];

type Row = Record<string, any>;

export default function ItemForm({ item }: { item?: Row }) {
    const router = useRouter();
    const [units, setUnits] = useState<Row[]>(item?.units ?? []);
    const [parts, setParts] = useState<Row[]>(item?.components ?? []);
    const { data: all } = useItems();
    const initial = item ?? {
        unit: "pcs",
        tax_rate: 18,
        sale_price: 0,
        purchase_price: 0,
        reorder_level: 0,
        reorder_qty: 0,
        is_active: true,
    };

    return (
        <div className="card">
            <Form
                fields={FIELDS}
                initial={initial}
                submit={item ? "Save item" : "Add item"}
                onSubmit={async (v) => {
                    const body: Row = Object.fromEntries(FIELDS.map((f) => [f.name, v[f.name] ?? (f.type === "checkbox" ? false : null)]));
                    body.units = units.filter((u) => u.unit && u.factor).map((u) => ({ unit: u.unit, factor: Number(u.factor) }));
                    body.components = parts
                        .filter((p) => p.item_id && p.qty)
                        .map((p) => ({ item_id: Number(p.item_id), qty: Number(p.qty) }));
                    const saved = await saveItem(body, item?.id);
                    router.push(`/items/${saved.id}`);
                }}
            >
                <fieldset className="wide">
                    <legend>Other units (for example 1 box = 50 pcs)</legend>
                    {units.map((u, i) => (
                        <div key={i} className="actions">
                            <input
                                aria-label="Unit name"
                                placeholder="box"
                                value={u.unit}
                                onChange={(e) => setUnits(units.map((x, n) => (n === i ? { ...x, unit: e.target.value } : x)))}
                                style={{ width: 120 }}
                            />
                            <input
                                aria-label="Base units inside"
                                type="number"
                                step="any"
                                placeholder="50"
                                value={u.factor}
                                onChange={(e) => setUnits(units.map((x, n) => (n === i ? { ...x, factor: e.target.value } : x)))}
                                style={{ width: 120 }}
                            />
                            <button type="button" onClick={() => setUnits(units.filter((_, n) => n !== i))}>
                                Remove
                            </button>
                        </div>
                    ))}
                    <button type="button" onClick={() => setUnits([...units, { unit: "", factor: "" }])}>
                        Add unit
                    </button>
                </fieldset>
                <fieldset className="wide">
                    <legend>Kit contents (used when “kit” is ticked)</legend>
                    {parts.map((p, i) => (
                        <div key={i} className="actions">
                            <select
                                aria-label="Component"
                                value={p.item_id}
                                onChange={(e) => setParts(parts.map((x, n) => (n === i ? { ...x, item_id: e.target.value } : x)))}
                                style={{ width: 260 }}
                            >
                                <option value="">Choose item…</option>
                                {all?.data
                                    .filter((x) => !x.is_kit && !x.track_batch && x.id !== item?.id)
                                    .map((x) => (
                                        <option key={x.id} value={x.id}>
                                            {x.name}
                                        </option>
                                    ))}
                            </select>
                            <input
                                aria-label="Quantity"
                                type="number"
                                step="any"
                                value={p.qty}
                                onChange={(e) => setParts(parts.map((x, n) => (n === i ? { ...x, qty: e.target.value } : x)))}
                                style={{ width: 120 }}
                            />
                            <button type="button" onClick={() => setParts(parts.filter((_, n) => n !== i))}>
                                Remove
                            </button>
                        </div>
                    ))}
                    <button type="button" onClick={() => setParts([...parts, { item_id: "", qty: 1 }])}>
                        Add component
                    </button>
                </fieldset>
            </Form>
        </div>
    );
}
