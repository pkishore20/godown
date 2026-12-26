"use client";
import JsBarcode from "jsbarcode";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { useItems } from "@/features/items/hooks/useItems";
import { PageHead } from "@/shared/components/PageHead";
import { money } from "@/shared/lib/format";
import type { Item } from "@/features/items/types";

function Bin({ item }: { item: Item }) {
    const ref = useRef<SVGSVGElement>(null);
    useEffect(() => {
        if (ref.current)
            JsBarcode(ref.current, item.barcode || item.sku, { format: "CODE128", height: 38, width: 1.4, fontSize: 11, margin: 2 });
    }, [item]);
    return (
        <div className="bin">
            <strong>{item.name}</strong>
            <div>
                {item.sku} · {money(item.sale_price)}
            </div>
            <svg ref={ref} />
        </div>
    );
}

function Labels() {
    const preset = useSearchParams().get("item");
    const { data } = useItems();
    const [id, setId] = useState(preset ?? "");
    const [count, setCount] = useState(12);
    const item = data?.data.find((i) => String(i.id) === id);
    return (
        <>
            <PageHead title="Labels" note="Shelf and product labels with a scannable barcode.">
                <button className="primary" disabled={!item} onClick={() => window.print()}>
                    Print
                </button>
            </PageHead>
            <div className="form card no-print">
                <label className="field">
                    <span>Item</span>
                    <select value={id} onChange={(e) => setId(e.target.value)}>
                        <option value="">Choose…</option>
                        {data?.data.map((i) => (
                            <option key={i.id} value={i.id}>
                                {i.name}
                            </option>
                        ))}
                    </select>
                </label>
                <label className="field">
                    <span>Copies</span>
                    <input
                        type="number"
                        min={1}
                        max={200}
                        value={count}
                        onChange={(e) => setCount(Math.min(200, Math.max(1, Number(e.target.value))))}
                    />
                </label>
            </div>
            {item && (
                <div className="labels">
                    {Array.from({ length: count }, (_, n) => (
                        <Bin key={n} item={item} />
                    ))}
                </div>
            )}
        </>
    );
}

export default function LabelsScreen() {
    return (
        <Suspense>
            <Labels />
        </Suspense>
    );
}
