import type { ReactNode } from "react";

export function PageHead({ title, note, children }: { title: string; note?: ReactNode; children?: ReactNode }) {
    return (
        <header className="page-head">
            <div>
                <h1>{title}</h1>
                {note && <p className="muted">{note}</p>}
            </div>
            {children && <div className="actions">{children}</div>}
        </header>
    );
}
