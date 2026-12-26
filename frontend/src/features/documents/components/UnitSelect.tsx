"use client";
import { useItem } from "@/features/items/hooks/useItems";
import type { Item } from "@/features/items/types";

export default function UnitSelect({
    item,
    fallback,
    value,
    disabled,
    onChange,
}: {
    item?: Item;
    fallback: string[];
    value: string;
    disabled: boolean;
    onChange: (u: string, factor: number) => void;
}) {
    const { data } = useItem(item?.id);
    const extra = data?.units ?? [];
    const names = [...fallback, ...extra.map((u) => u.unit)];
    return (
        <select
            aria-label="Unit"
            value={value}
            disabled={disabled || !item}
            onChange={(e) => onChange(e.target.value, extra.find((u) => u.unit === e.target.value)?.factor ?? 1)}
        >
            {(names.length ? names : [value]).map((u) => (
                <option key={u} value={u}>
                    {u}
                </option>
            ))}
        </select>
    );
}
