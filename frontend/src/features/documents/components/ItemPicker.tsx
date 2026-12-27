"use client";
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/shared/components/Icon";
import type { Item } from "@/features/items/types";

export const itemLabel = (i: Item) => `${i.name} (${i.sku})`;

/** Search or pick from the item list, or keep whatever is typed as a line of its own. */
export default function ItemPicker({
    items,
    value,
    linked,
    disabled,
    onChange,
}: {
    items: Item[];
    value: string;
    /** The text belongs to an item in the list. */
    linked: boolean;
    disabled: boolean;
    onChange: (text: string) => void;
}) {
    const [open, setOpen] = useState(false);
    const listId = useId();
    const [typing, setTyping] = useState(false);
    const [at, setAt] = useState(0);
    const [box, setBox] = useState({ top: 0, left: 0, width: 0 });
    const input = useRef<HTMLInputElement>(null);
    const list = useRef<HTMLUListElement>(null);

    // Opening the list shows everything; it narrows only once the user types.
    const wanted = typing ? value.trim().toLowerCase() : "";
    const found = items.filter((i) => !wanted || itemLabel(i).toLowerCase().includes(wanted)).slice(0, 50);
    const custom = value.trim() && !linked ? value.trim() : "";
    const count = found.length + (custom ? 1 : 0);

    // The table scrolls sideways and would cut the list off, so it is placed on the page itself.
    useLayoutEffect(() => {
        if (!open) return;
        const place = () => {
            const r = input.current!.getBoundingClientRect();
            const width = Math.max(r.width, 300);
            setBox({ top: r.bottom + 4, left: Math.max(8, Math.min(r.left, window.innerWidth - width - 8)), width });
        };
        place();
        window.addEventListener("scroll", place, true);
        window.addEventListener("resize", place);
        return () => {
            window.removeEventListener("scroll", place, true);
            window.removeEventListener("resize", place);
        };
    }, [open]);

    useEffect(() => {
        list.current?.children[at]?.scrollIntoView({ block: "nearest" });
    }, [at]);

    const show = () => {
        if (disabled || open) return;
        setOpen(true);
        setTyping(false);
        setAt(0);
    };
    const choose = (n: number) => {
        if (found[n]) onChange(itemLabel(found[n]));
        setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            if (!open) return show();
            setAt((n) => Math.min(Math.max(n + (e.key === "ArrowDown" ? 1 : -1), 0), Math.max(count - 1, 0)));
        } else if (e.key === "Enter" && open) {
            // Choosing from the list must not save the whole document.
            e.preventDefault();
            choose(at);
        } else if (e.key === "Escape" || e.key === "Tab") setOpen(false);
    };

    return (
        <div className="picker">
            <Icon d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4" />
            <input
                ref={input}
                required
                role="combobox"
                aria-controls={listId}
                aria-expanded={open}
                aria-label="Item details"
                autoComplete="off"
                placeholder="Search"
                maxLength={255}
                value={value}
                disabled={disabled}
                onFocus={show}
                onClick={show}
                onBlur={() => setOpen(false)}
                onKeyDown={key}
                onChange={(e) => {
                    onChange(e.target.value);
                    setOpen(true);
                    setTyping(true);
                    setAt(0);
                }}
            />
            <Icon d="M6 9l6 6 6-6" />
            {open &&
                createPortal(
                    // Keeping the focus in the box lets a click land before the list closes.
                    <ul ref={list} id={listId} role="listbox" className="picker-list" style={box} onMouseDown={(e) => e.preventDefault()}>
                        {found.map((i, n) => (
                            <li key={i.id} role="option" aria-selected={n === at} onMouseEnter={() => setAt(n)} onClick={() => choose(n)}>
                                <span>{itemLabel(i)}</span>
                                <small>
                                    {i.on_hand} {i.unit} in stock
                                </small>
                            </li>
                        ))}
                        {custom && (
                            <li role="option" aria-selected={at === found.length} onMouseEnter={() => setAt(found.length)} onClick={() => choose(found.length)}>
                                <span>Use “{custom}” as typed</span>
                                <small>no stock change</small>
                            </li>
                        )}
                        {!count && <li className="muted">No items yet. Type a name to add it by hand.</li>}
                    </ul>,
                    document.body,
                )}
        </div>
    );
}
