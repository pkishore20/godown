"use client";
import type { ReactNode } from "react";
import { InToolbar, useToolbar } from "@/shared/components/Toolbar";

export function PageHead({ title, note, children }: { title: string; note?: ReactNode; children?: ReactNode }) {
    // A title the breadcrumbs already show is kept for screen readers only.
    const repeated = useToolbar().crumb.toLowerCase() === title.toLowerCase();
    return (
        <>
            <header className={repeated && !note ? "sr-only" : "page-head"}>
                <div>
                    <h1 className={repeated ? "sr-only" : undefined}>{title}</h1>
                    {note && <p className="muted">{note}</p>}
                </div>
            </header>
            {children && (
                <InToolbar>
                    <div className="actions">{children}</div>
                </InToolbar>
            )}
        </>
    );
}
