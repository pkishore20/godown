"use client";
import { useApi } from "@/lib/api";
import { label } from "@/lib/format";
import { Crud } from "@/components/ui";

const ROLES: [string, string, string][] = [
  ["owner", "Owner", "Everything, including users and plan"], ["manager", "Manager", "All work and approvals, no settings"], ["sales", "Sales", "Quotes, orders, invoices"],
  ["purchase", "Purchase", "Orders, receipts, bills"], ["warehouse", "Warehouse", "Stock, transfers, counts"], ["accountant", "Accountant", "Accounts and reports"],
];

export default function Users() {
  const { data: branches } = useApi<any[]>("branches");
  return (
    <Crud title="Users & roles" note={ROLES.map(([, n, d]) => `${n}: ${d}`).join(". ")} path="settings/users" addLabel="Add user" initial={{ role: "sales", is_active: true }}
      fields={[
        { name: "name", label: "Name", required: true }, { name: "email", label: "Email", type: "email", required: true },
        { name: "password", label: "Password", type: "password", hint: "Required for new users. Leave empty to keep." },
        { name: "role", label: "Role", type: "select", required: true, options: ROLES.map(([v, n]) => [v, n]) },
        { name: "branch_id", label: "Branch", type: "select", options: (branches ?? []).map((b) => [b.id, b.name]) },
        { name: "is_active", label: "Can sign in", type: "checkbox" },
      ]}
      columns={[
        { head: "Name", cell: (r) => r.name }, { head: "Email", cell: (r) => r.email }, { head: "Role", cell: (r) => label(r.role) },
        { head: "Branch", cell: (r) => r.branch?.name ?? "All" }, { head: "Active", cell: (r) => r.is_active ? "Yes" : "No" },
      ]} />
  );
}
