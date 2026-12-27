"use client";
import { EXPENSES, deleteExpense } from "@/features/accounts/api";
import { useBranches } from "@/features/stock/hooks/useStock";
import { Crud } from "@/shared/components/Crud";
import { useAction } from "@/shared/hooks/useAction";
import { useSession } from "@/shared/hooks/useSession";
import { day, label, money, today } from "@/shared/lib/format";

export default function ExpensesScreen() {
    const { user, can } = useSession();
    const { data: branches } = useBranches();
    const { run } = useAction();
    return (
        <>
            <Crud
                title="Expenses"
                paged
                canAdd={can("accounts.create")}
                canEdit={can("accounts.edit")}
                path={EXPENSES}
                addLabel="Add expense"
                initial={{ date: today(), method: "cash", branch_id: user.branch_id }}
                fields={[
                    { name: "date", label: "Date", type: "date", required: true },
                    { name: "category", label: "Category", required: true, hint: "Rent, transport, salary…" },
                    { name: "vendor", label: "Paid to" },
                    { name: "amount", label: "Amount", type: "number", required: true },
                    { name: "tax_amount", label: "GST included", type: "number" },
                    {
                        name: "method",
                        label: "Method",
                        type: "select",
                        required: true,
                        options: [
                            ["cash", "Cash"],
                            ["upi", "UPI"],
                            ["bank", "Bank"],
                            ["card", "Card"],
                            ["cheque", "Cheque"],
                        ],
                    },
                    {
                        name: "branch_id",
                        label: "Branch",
                        type: "select",
                        required: true,
                        options: (branches ?? []).map((b) => [b.id, b.name]),
                    },
                    { name: "notes", label: "Notes", type: "textarea" },
                ]}
                columns={[
                    { head: "Date", sort: "date", cell: (r) => day(r.date) },
                    { head: "Category", sort: "category", cell: (r) => r.category },
                    { head: "Paid to", sort: "vendor", cell: (r) => r.vendor || "-" },
                    { head: "Method", sort: "method", cell: (r) => label(r.method) },
                    { head: "Amount", sort: "amount", num: true, cell: (r) => money(r.amount) },
                    ...(can("accounts.delete")
                        ? [
                    {
                        head: "Remove",
                        cell: (r: any) => (
                            <button
                                className="danger"
                                onClick={() => window.confirm("Delete this expense?") && run(() => deleteExpense(r.id), "Deleted")}
                            >
                                Delete
                            </button>
                        ),
                    },
                          ]
                        : []),
                ]}
            />
        </>
    );
}
