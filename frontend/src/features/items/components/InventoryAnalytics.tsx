"use client";
import { AnalyticsPanel, Stat } from "@/shared/components/Stat";
import { useInventory } from "@/features/dashboard/hooks/useDashboard";
import { useSession } from "@/shared/hooks/useSession";
import { money, qty } from "@/shared/lib/format";

/** Three figures above the item and stock lists. The stock value is cost, so it needs costs.view. */
export function InventoryAnalytics({ module }: { module: "items" | "stock" }) {
    const { can } = useSession();
    const allowed = can(`${module}.analytics`) && can("stock.analytics");
    const { data } = useInventory(7, allowed);
    if (!allowed || !data) return null;
    const value = data.value === null ? null : (["Stock value", money(data.value)] as const);
    const cards =
        module === "items"
            ? [["Total items", qty(data.items)], ["Low stock", qty(data.low)], ["Out of stock", qty(data.out)]]
            : [["Units on hand", qty(data.units)], ["Low stock", qty(data.low)], value ?? ["Out of stock", qty(data.out)]];
    return (
        <AnalyticsPanel>
            <div className="stats">
                {cards.map(([title, figure]) => (
                    <Stat key={title} title={title} value={figure} />
                ))}
            </div>
        </AnalyticsPanel>
    );
}
