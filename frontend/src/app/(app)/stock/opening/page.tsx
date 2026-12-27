import StockOrders from "@/features/stock/components/StockOrders";
export default function Page() {
    return <StockOrders title="Opening stock" list={["opening"]} types={["opening"]} />;
}
