import StockOrders from "@/features/stock/components/StockOrders";
export default function Page() {
    return <StockOrders title="Counts" note="Count a shelf, check the difference, then post it." list={["count"]} types={["count"]} />;
}
