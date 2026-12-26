"use client";
import Link from "next/link";
import { useAll } from "@/lib/api";
import { PageHead, State } from "@/components/ui";
import PickList from "@/components/trade/PickList";

export default function PickPack() {
  const { data: a, error } = useAll("documents?type=sales_order&status=confirmed");
  const { data: b } = useAll("documents?type=sales_order&status=partial");
  const orders = a && b ? [...a.data, ...b.data] : undefined;
  return (
    <>
      <PageHead title="Pick & pack" note="Tick each line as it goes in the box, then raise the challan." />
      {!orders ? <State error={error} loading /> : !orders.length ? <div className="empty">No orders are waiting to be packed. <Link href="/sales/sales_order/new">Create a sales order</Link></div>
        : <div className="cols">{orders.map((o) => <PickList key={o.id} id={o.id} />)}</div>}
    </>
  );
}
