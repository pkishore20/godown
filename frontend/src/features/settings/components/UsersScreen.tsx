"use client";
import { USERS } from "@/features/settings/api";
import { useBranches } from "@/features/stock/hooks/useStock";
import { Crud } from "@/shared/components/Crud";
import { useApi } from "@/shared/hooks/useApi";

const ROLES: [string, string, string][] = [
    ["owner", "Owner", "Everything, including users and plan"],
    ["manager", "Manager", "All work and approvals, no settings"],
    ["sales", "Sales", "Quotes, orders, invoices"],
    ["purchase", "Purchase", "Orders, receipts, bills"],
    ["warehouse", "Warehouse", "Stock, transfers, counts"],
    ["accountant", "Accountant", "Accounts and reports"],
];

export default function UsersScreen() {
    const { data: branches } = useBranches();
    const { data: roles } = useApi<{ custom: { id: number; name: string }[] }>("settings/roles");
    return (
        <Crud
            title="Users & roles"
            note={ROLES.map(([, n, d]) => `${n}: ${d}`).join(". ")}
            path={USERS}
            addLabel="Add user"
            initial={{ role: "sales", is_active: true }}
            fields={[
                { name: "name", label: "Name", required: true },
                { name: "email", label: "Email", type: "email", required: true },
                { name: "password", label: "Password", type: "password", hint: "Required for new users. Leave empty to keep." },
                { name: "role", label: "Role", type: "select", required: true, options: [...ROLES.map(([v, n]): [string, string] => [v, n]), ...(roles?.custom ?? []).map((r): [string, string] => [`custom:${r.id}`, r.name])] },
                { name: "branch_id", label: "Branch", type: "select", options: (branches ?? []).map((b) => [b.id, b.name]) },
                { name: "is_active", label: "Can sign in", type: "checkbox" },
            ]}
            columns={[
                { head: "Name", cell: (r) => r.name },
                { head: "Email", cell: (r) => r.email },
                { head: "Role", cell: (r) => r.role_name },
                { head: "Branch", cell: (r) => r.branch?.name ?? "All" },
                { head: "Active", cell: (r) => (r.is_active ? "Yes" : "No") },
            ]}
        />
    );
}
