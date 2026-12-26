import type { ReactNode } from "react";

export function Stat({ title, value, sub, tone }: { title: string; value: ReactNode; sub?: ReactNode; tone?: "bad" | "good" }) {
    return (
        <div className="stat">
            <span>{title}</span>
            <strong className={tone}>{value}</strong>
            {sub && <small>{sub}</small>}
        </div>
    );
}
