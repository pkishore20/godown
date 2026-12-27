"use client";
import { useEffect, useState, type ReactNode } from "react";
import { PageHead } from "@/shared/components/PageHead";

/**
 * A form that takes over the screen instead of opening as a popup. Opening adds a history entry,
 * so the browser's Back button closes it.
 */
export function useFormPage<T>() {
    const [value, setValue] = useState<T | null>(null);
    useEffect(() => {
        const back = () => setValue(null);
        window.addEventListener("popstate", back);
        return () => window.removeEventListener("popstate", back);
    }, []);
    const open = (v: T) => {
        window.history.pushState(null, "", `${window.location.pathname}?form=open`);
        setValue(v);
        window.scrollTo(0, 0);
    };
    const close = () => window.history.back();
    return [value, open, close, setValue] as const;
}

export function FormPage({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
    return (
        <>
            <PageHead title={title}>
                <button type="button" onClick={onClose}>
                    Back
                </button>
            </PageHead>
            <section className="card form-page">
                {children}
            </section>
        </>
    );
}
