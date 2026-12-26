"use client";
import Link from "next/link";
import { useState } from "react";
import { useApi } from "@/lib/api";
import { money, qty } from "@/lib/format";
import { useSession } from "@/components/session";
import { BinGauge, List, PageHead, Tag } from "@/components/ui";

export default function Items() {
  const { can } = useSession();
  const [category, setCategory] = useState("");
  const [low, setLow] = useState(false);
  const { data: categories } = useApi<string[]>("items/categories");
  return (
    <>
      <PageHead title="All items">
        <select aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All categories</option>{categories?.map((c) => <option key={c}>{c}</option>)}
        </select>
        <button aria-pressed={low} className={low ? "primary" : undefined} onClick={() => setLow(!low)}>Low stock only</button>
        {can("items.edit") && <Link className="button primary" href="/items/new">New item</Link>}
      </PageHead>
      <List<any> path={`items?category=${encodeURIComponent(category)}&low=${low ? 1 : 0}`} search="Search name, code or barcode" href={(r) => `/items/${r.id}`}
        empty={<>No items yet. <Link href="/items/new">Add the first one</Link> or <Link href="/settings/import">import a file</Link>.</>}
        columns={[
          { head: "Code", cell: (r) => <Tag>{r.sku}</Tag> },
          { head: "Name", cell: (r) => r.name },
          { head: "Category", cell: (r) => r.category || "-" },
          { head: "On hand", num: true, cell: (r) => r.is_kit ? "Kit" : <span>{qty(r.on_hand)} {r.unit}<BinGauge onHand={r.on_hand} level={r.reorder_level} /></span> },
          { head: "Sale price", num: true, cell: (r) => money(r.sale_price) },
        ]} />
    </>
  );
}
