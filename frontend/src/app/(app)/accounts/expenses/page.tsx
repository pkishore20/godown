"use client";
import { api, useApi } from "@/lib/api";
import { day, label, money, today } from "@/lib/format";
import { useSession } from "@/components/session";
import { Crud, useAction } from "@/components/ui";

export default function Expenses() {
  const { user } = useSession();
  const { data: branches } = useApi<any[]>("branches");
  const { run } = useAction();
  return (
    <Crud title="Expenses" path="accounts/expenses" addLabel="Add expense" initial={{ date: today(), method: "cash", branch_id: user.branch_id }}
      fields={[
        { name: "date", label: "Date", type: "date", required: true },
        { name: "category", label: "Category", required: true, hint: "Rent, transport, salary…" },
        { name: "vendor", label: "Paid to" },
        { name: "amount", label: "Amount", type: "number", required: true },
        { name: "tax_amount", label: "GST included", type: "number" },
        { name: "method", label: "Method", type: "select", required: true, options: [["cash", "Cash"], ["upi", "UPI"], ["bank", "Bank"], ["card", "Card"], ["cheque", "Cheque"]] },
        { name: "branch_id", label: "Branch", type: "select", required: true, options: (branches ?? []).map((b) => [b.id, b.name]) },
        { name: "notes", label: "Notes", type: "textarea" },
      ]}
      columns={[
        { head: "Date", cell: (r) => day(r.date) }, { head: "Category", cell: (r) => r.category }, { head: "Paid to", cell: (r) => r.vendor || "-" },
        { head: "Method", cell: (r) => label(r.method) }, { head: "Amount", num: true, cell: (r) => money(r.amount) },
        { head: "Remove", cell: (r) => <button className="danger" onClick={() => window.confirm("Delete this expense?") && run(() => api(`accounts/expenses/${r.id}`, "DELETE"), "Deleted")}>Delete</button> },
      ]} />
  );
}
