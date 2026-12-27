"use client";
import { AnalyticsPanel, Stat } from "@/shared/components/Stat";
import { useApi } from "@/shared/hooks/useApi";
import { money, qty } from "@/shared/lib/format";

/** Collapsible totals above a list, following its filters. Figures the role may not see arrive as null. */
export function Analytics({ path, cards }: { path: string; cards: { key: string; title: string; /** A number of things rather than money. */ count?: boolean }[] }) {
    const { data } = useApi<Record<string, number | null>>(path, { keepPreviousData: true });
    if (!data || data[cards[0].key] === null) return null;
    return (
        <AnalyticsPanel>
            <div className="stats">
                {cards
                    .filter((c) => data[c.key] !== null)
                    .map((c, i) => (
                        <Stat key={c.key} title={c.title} value={c.count ? qty(data[c.key]) : money(data[c.key])} sub={i === 0 && !c.count ? `${data.count} records` : undefined} />
                    ))}
            </div>
        </AnalyticsPanel>
    );
}
