import StockOrders from "@/features/stock/components/StockOrders";
export default function Page() {
    return <StockOrders title="Opening stock" note="What you held on the day you started." list={["opening"]} types={["opening"]} />;
}
