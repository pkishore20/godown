"use client";
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import ItemProfile from "@/features/items/components/ItemProfile";
import { useItem } from "@/features/items/hooks/useItems";
import { Modal } from "@/shared/components/Modal";
import { State } from "@/shared/components/State";
import { Tag } from "@/shared/components/Tag";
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
    const router = useRouter();
    const [info, setInfo] = useState(false);
    const chosen = linked ? items.find((i) => itemLabel(i) === value) : undefined;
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
    // The row after the last item is not an item: it opens the page to add one.
    const addAt = count;

    // The table scrolls sideways and would cut the list off, so it is placed on the page itself.
    useLayoutEffect(() => {
        if (!open) return;
        const place = () => {
            const r = input.current!.getBoundingClientRect();
            const width = Math.max(r.width, 300);
            setBox({
                top: r.bottom + 4,
                left: Math.max(8, Math.min(r.left, window.innerWidth - width - 8)),
                width,
            });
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
        if (n === addAt) return router.push("/items/new");
        if (found[n]) onChange(itemLabel(found[n]));
        setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            if (!open) return show();
            setAt((n) => Math.min(Math.max(n + (e.key === "ArrowDown" ? 1 : -1), 0), count));
        } else if (e.key === "Enter" && open) {
            // Choosing from the list must not save the whole document.
            e.preventDefault();
            choose(at);
        } else if (e.key === "Escape" || e.key === "Tab") setOpen(false);
    };

    return (
        <div className="item-pick">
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
                                <li
                                    role="option"
                                    aria-selected={at === found.length}
                                    onMouseEnter={() => setAt(found.length)}
                                    onClick={() => choose(found.length)}
                                >
                                    <span>Use “{custom}” as typed</span>
                                    <small>no stock change</small>
                                </li>
                            )}
                            {!count && <li className="muted">No items yet. Type a name to add it by hand.</li>}
                            <li
                                role="option"
                                className="add-row"
                                aria-selected={at === addAt}
                                onMouseEnter={() => setAt(addAt)}
                                onClick={() => choose(addAt)}
                            >
                                <span>+ Add new item</span>
                            </li>
                        </ul>,
                        document.body,
                    )}
            </div>
            {chosen && (
                <button
                    type="button"
                    className="icon-btn"
                    title="View details"
                    aria-label={`View details of ${chosen.name}`}
                    onClick={() => setInfo(true)}
                >
                    <Icon d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5M12 8h.01" />
                </button>
            )}
            {info && chosen && <ItemDetails id={chosen.id} name={chosen.name} onClose={() => setInfo(false)} />}
        </div>
    );
}

function ItemDetails({ id, name, onClose }: { id: number; name: string; onClose: () => void }) {
    const { data, error } = useItem(String(id));
    return createPortal(
        <Modal title={name} onClose={onClose} wide>
            {data ? (
                <>
                    <p className="muted">
                        <Tag>{data.sku}</Tag> {data.category} {data.hsn && `· HSN ${data.hsn}`} · GST {data.tax_rate}%
                    </p>
                    <ItemProfile i={data} />
                </>
            ) : (
                <State error={error} loading />
            )}
            <p>
                <Link href={`/items/${id}`}>Open full page</Link>
            </p>
        </Modal>,
        document.body,
    );
}
