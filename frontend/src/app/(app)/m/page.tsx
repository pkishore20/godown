"use client";
import Link from "next/link";
import { useApi } from "@/lib/api";
import { money } from "@/lib/format";
import { useSession } from "@/components/session";
import { InstallButton } from "@/components/Pwa";
import { Stat } from "@/components/ui";

const TILES = [
  ["/m/sale", "Quick sale", "Scan, take money", "sales.edit"], ["/m/item", "Find item", "Stock and price", "items.view"], ["/m/count", "Cycle count", "Count a shelf", "stock.edit"],
  ["/m/receive", "Receive goods", "Against a purchase order", "purchases.edit"], ["/m/pick", "Pick list", "Pack open orders", "sales.view"], ["/m/approvals", "Approvals", "Yes or no", "approve"],
];

export default function PhoneHome() {
  const { user, can } = useSession();
  const { data } = useApi<any>("dashboard");
  return (
    <>
      <h1>Hello, {user.name.split(" ")[0]}</h1>
      {data?.sales_today != null && <div className="stats" style={{ marginTop: 12 }}><Stat title="Sales today" value={money(data.sales_today)} /><Stat title="To collect" value={money(data.receivable)} /></div>}
      <div className="tiles" style={{ margin: "12px 0" }}>
        {TILES.filter((t) => can(t[3])).map(([href, title, sub]) => <Link key={href} href={href}>{title}{href === "/m/approvals" && data?.approvals > 0 && ` (${data.approvals})`}<small>{sub}</small></Link>)}
      </div>
      <InstallButton />
    </>
  );
}
