"use client";
import { useAll } from "@/lib/api";
import { qty } from "@/lib/format";
import { PageHead, Table, Tag } from "@/components/ui";

export default function UnitsKits() {
  const { data } = useAll("items");
  return (
    <>
      <PageHead title="Units & kits" note="Open an item to add a pack size or to define what a kit contains." />
      <Table rows={data?.data} href={(r: any) => `/items/${r.id}/edit`} columns={[
        { head: "Code", cell: (r: any) => <Tag>{r.sku}</Tag> },
        { head: "Item", cell: (r: any) => r.name },
        { head: "Base unit", cell: (r: any) => r.unit },
        { head: "Kind", cell: (r: any) => r.is_kit ? "Kit" : "Single item" },
        { head: "On hand", num: true, cell: (r: any) => r.is_kit ? "-" : qty(r.on_hand) },
      ]} />
    </>
  );
}
