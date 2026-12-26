"use client";
import StockOrders from "@/components/StockOrders";
export default function Page() { return <StockOrders title="Transfers & adjustments" note="Move stock between places, or correct it with a reason." list={["transfer", "adjustment"]} types={["transfer", "adjustment"]} />; }
