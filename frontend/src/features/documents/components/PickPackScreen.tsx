"use client";
import Link from "next/link";
import PickList from "@/features/documents/components/PickList";
import { useOpenOrders } from "@/features/documents/hooks/useDocuments";
import { PageHead } from "@/shared/components/PageHead";
import { State } from "@/shared/components/State";

export default function PickPackScreen() {
    const { orders, error } = useOpenOrders("sales_order");
    return (
        <>
            <PageHead title="Pick & pack" note="Tick each line as it goes in the box, then raise the challan." />
            {!orders ? (
                <State error={error} loading />
            ) : !orders.length ? (
                <div className="empty">
                    No orders are waiting to be packed. <Link href="/sales/sales_order/new">Create a sales order</Link>
                </div>
            ) : (
                <div className="cols">
                    {orders.map((o) => (
                        <PickList key={o.id} id={o.id} />
                    ))}
                </div>
            )}
        </>
    );
}
