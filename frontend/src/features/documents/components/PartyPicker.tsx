"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { PARTY } from "@/features/parties/constants";
import type { Party } from "@/features/parties/types";
import { Icon } from "@/shared/components/Icon";
import PartyProfile from "@/features/parties/components/PartyProfile";
import { useParty } from "@/features/parties/hooks/useParties";
import { State } from "@/shared/components/State";
import { Modal } from "@/shared/components/Modal";
import type { PartyType } from "@/shared/types";

/** Search the customers (or vendors), add a new one, or read the chosen one's details, without leaving the paper. */
export default function PartyPicker({
    parties,
    value,
    type,
    emptyLabel,
    required,
    disabled,
    onChange,
}: {
    parties: Party[];
    value: string;
    /** Which side a newly added contact belongs to. */
    type: PartyType;
    emptyLabel: string;
    required: boolean;
    disabled: boolean;
    onChange: (id: string) => void;
}) {
    const listId = useId();
    const [open, setOpen] = useState(false);
    const [typing, setTyping] = useState(false);
    const [text, setText] = useState("");
    const [at, setAt] = useState(0);
    const [info, setInfo] = useState(false);
    const router = useRouter();
    const addPath = `${PARTY[type].base}/new`;

    const chosen = parties.find((p) => String(p.id) === value);
    const shown = typing ? text : (chosen?.name ?? "");
    const q = typing ? text.trim().toLowerCase() : "";
    const found = parties.filter((p) => !q || `${p.name} ${p.phone ?? ""} ${p.code} ${p.gstin ?? ""}`.toLowerCase().includes(q)).slice(0, 50);
    // The first row clears the choice, as the plain dropdown did.
    const rows: (Party | null)[] = [...(q ? [] : [null]), ...found];

    const pick = (n: number) => {
        // The last row is not a contact: it opens the page to add one.
        if (n === rows.length) return router.push(addPath);
        const row = rows[n];
        if (row !== undefined) onChange(row ? String(row.id) : "");
        setOpen(false);
        setTyping(false);
    };
    const key = (e: KeyboardEvent) => {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            if (!open) return setOpen(true);
            setAt((n) => Math.min(Math.max(n + (e.key === "ArrowDown" ? 1 : -1), 0), rows.length));
        } else if (e.key === "Enter" && open) {
            // Choosing from the list must not save the whole document.
            e.preventDefault();
            pick(at);
        } else if (e.key === "Escape" || e.key === "Tab") {
            setOpen(false);
            setTyping(false);
        }
    };

    return (
        <div className="party-pick">
            <div className="picker">
                <Icon d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4" />
                <input
                    required={required}
                    role="combobox"
                    aria-controls={listId}
                    aria-expanded={open}
                    aria-label={emptyLabel}
                    autoComplete="off"
                    placeholder={value ? "" : emptyLabel}
                    value={shown}
                    disabled={disabled}
                    onFocus={() => !disabled && setOpen(true)}
                    onClick={() => !disabled && setOpen(true)}
                    onBlur={() => {
                        setOpen(false);
                        setTyping(false);
                    }}
                    onKeyDown={key}
                    onChange={(e) => {
                        setText(e.target.value);
                        setTyping(true);
                        setOpen(true);
                        setAt(0);
                    }}
                />
                <Icon d="M6 9l6 6 6-6" />
                {open && (
                    // Keeping the focus in the box lets a click land before the list closes.
                    <ul id={listId} role="listbox" className="party-list" onMouseDown={(e) => e.preventDefault()}>
                        {rows.map((p, n) => (
                            <li key={p?.id ?? "none"} role="option" aria-selected={n === at} onMouseEnter={() => setAt(n)} onClick={(e) => {
                                    // The list sits inside a label: without this the click would reach the box and reopen the list.
                                    e.preventDefault();
                                    pick(n);
                                }}>
                                <span>{p ? p.name : emptyLabel}</span>
                                {p && <small>{[p.type === "supplier" && type !== "supplier" ? "Vendor" : null, p.phone, p.city].filter(Boolean).join(" · ")}</small>}
                            </li>
                        ))}
                        {!found.length && <li className="muted">No match.</li>}
                        <li role="option" className="add-row" aria-selected={at === rows.length} onMouseEnter={() => setAt(rows.length)} onClick={(e) => {
                                e.preventDefault();
                                pick(rows.length);
                            }}>
                            <span>+ Add new {PARTY[type].one.toLowerCase()}</span>
                        </li>
                    </ul>
                )}
            </div>
            {chosen && (
                <button type="button" className="icon-btn" title="View details" aria-label={`View details of ${chosen.name}`} onClick={() => setInfo(true)}>
                    <Icon d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5M12 8h.01" />
                </button>
            )}
            {info && chosen && <Details party={chosen} onClose={() => setInfo(false)} />}
        </div>
    );
}

function Details({ party, onClose }: { party: Party; onClose: () => void }) {
    const { data, error } = useParty(String(party.id));
    return createPortal(
        <Modal title={party.name} onClose={onClose} wide>
            {data ? <PartyProfile p={data} log={false} /> : <State error={error} loading />}
            <p>
                <Link href={`${PARTY[party.type].base}/${party.id}`}>Open full page</Link>
            </p>
        </Modal>,
        document.body,
    );
}
