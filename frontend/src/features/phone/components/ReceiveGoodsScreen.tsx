"use client";
import Link from "next/link";
import { useOpenOrders } from "@/features/documents/hooks/useDocuments";
import { day } from "@/shared/lib/format";

export default function ReceiveGoodsScreen() {
    const { orders } = useOpenOrders("purchase_order");
    return (
        <>
            <h1>Receive goods</h1>
            <p className="muted">Pick the order that arrived.</p>
            {orders?.length === 0 && <div className="card">No purchase orders are waiting.</div>}
            <div className="tiles">
                {orders?.map((o) => (
                    <Link key={o.id} href={`/purchases/goods_receipt/new?source=${o.id}`}>
                        {o.party?.name}
                        <small>
                            {o.number} · {day(o.date)}
                        </small>
                    </Link>
                ))}
            </div>
        </>
    );
}
