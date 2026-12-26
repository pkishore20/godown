"use client";
import { Crud, Tag } from "@/components/ui";

export default function Branches() {
  return (
    <Crud title="Branches" path="branches" addLabel="Add branch"
      fields={[{ name: "name", label: "Name", required: true }, { name: "code", label: "Short code", required: true }, { name: "address", label: "Address", type: "textarea" }]}
      columns={[{ head: "Name", cell: (r) => r.name }, { head: "Code", cell: (r) => <Tag>{r.code}</Tag> }, { head: "Address", cell: (r) => r.address || "-" }]} />
  );
}
