"use client";
import { useState } from "react";
import { useAccess } from "@/shared/hooks/useAccess";

const FORMATS = [
    ["xlsx", "Excel"],
    ["csv", "CSV"],
    ["pdf", "PDF"],
] as const;

export type FileFormat = (typeof FORMATS)[number][0];

/** The Export button and its three formats. Give either a download link per format, or a handler. */
export function ExportMenu({ href, onPick }: { href?: (format: FileFormat) => string; onPick?: (format: FileFormat) => void }) {
    const [open, setOpen] = useState(false);
    const allowed = useAccess();
    if (!allowed("export")) return null;
    return (
        <div
            className="export-menu"
            onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
            onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}
        >
            <button type="button" aria-haspopup="menu" aria-expanded={open} aria-label="Export" onClick={() => setOpen(!open)}>
                <span>Export</span>
            </button>
            {open && (
                // Keeping the focus lets a click land before the menu closes.
                <ul role="menu" onMouseDown={(e) => e.preventDefault()}>
                    {FORMATS.map(([format, text]) => (
                        <li key={format} role="none">
                            {href ? (
                                <a role="menuitem" href={href(format)} download onClick={() => setOpen(false)}>
                                    {text}
                                </a>
                            ) : (
                                <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => {
                                        setOpen(false);
                                        onPick?.(format);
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
