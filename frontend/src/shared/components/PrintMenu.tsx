"use client";
import { useState } from "react";
import { PRINT_SIZES, type PrintSize } from "@/shared/lib/print";

/** The Print button with a choice of paper: A4 or thermal roll. Give a link per size, or a handler. */
export function PrintMenu({ href, onPick }: { href?: (size: PrintSize) => string; onPick?: (size: PrintSize) => void }) {
    const [open, setOpen] = useState(false);
    return (
        <div
            className="export-menu"
            onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
            onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}
        >
            <button type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
                <span>Print</span>
            </button>
            {open && (
                // Keeping the focus lets a click land before the menu closes.
                <ul role="menu" onMouseDown={(e) => e.preventDefault()}>
                    {PRINT_SIZES.map(([size, text]) => (
                        <li key={size} role="none">
                            {href ? (
                                <a role="menuitem" href={href(size)} target="_blank" rel="noreferrer" onClick={() => setOpen(false)}>
                                    {text}
                                </a>
                            ) : (
                                <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => {
                                        setOpen(false);
                                        onPick?.(size);
                                    }}
                                >
                                    {text}
                                </button>
                            )}
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}

/** Beside the Print button of a print page: which paper it is laid out for. */
export function PaperSwitch({ size, onChange }: { size: PrintSize; onChange: (size: PrintSize) => void }) {
    return (
        <select aria-label="Paper" value={size} onChange={(e) => onChange(e.target.value as PrintSize)} style={{ width: "auto" }}>
            {PRINT_SIZES.map(([value, text]) => (
                <option key={value} value={value}>
                    {text}
                </option>
            ))}
        </select>
    );
}
