"use client";
import { useEffect, useState } from "react";

export function Toaster() {
    const [items, setItems] = useState<{ id: number; message: string; bad: boolean }[]>([]);
    useEffect(() => {
        const on = (e: Event) => {
            const t = { id: Date.now() + Math.random(), ...(e as CustomEvent).detail };
            setItems((l) => [...l, t]);
            setTimeout(() => setItems((l) => l.filter((x) => x.id !== t.id)), t.bad ? 7000 : 3500);
        };
        window.addEventListener("toast", on);
        return () => window.removeEventListener("toast", on);
    }, []);
    return (
        <div className="toasts" role="status" aria-live="polite">
            {items.map((t) => (
                <div key={t.id} className={t.bad ? "toast bad" : "toast"}>
                    {t.message}
                </div>
            ))}
        </div>
    );
}
