import StockOrders from "@/features/stock/components/StockOrders";
export default function Page() {
    return (
        <StockOrders
            title="Transfers & adjustments"
            list={["transfer", "adjustment"]}
            types={["transfer", "adjustment"]}
        />
    );
}
