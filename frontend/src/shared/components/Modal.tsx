"use client";
import { useEffect, type ReactNode } from "react";

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
    useEffect(() => {
        const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
        window.addEventListener("keydown", esc);
        return () => window.removeEventListener("keydown", esc);
    }, [onClose]);
    return (
        <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
            <div className={wide ? "modal wide" : "modal"} role="dialog" aria-modal="true" aria-label={title}>
                <header>
                    <h2>{title}</h2>
                    <button onClick={onClose} aria-label="Close">
                        ✕
                    </button>
                </header>
                {children}
            </div>
        </div>
    );
}
