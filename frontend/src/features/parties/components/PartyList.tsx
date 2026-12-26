"use client";
import Link from "next/link";
import { usePriceLists } from "@/features/items/hooks/useItems";
import { PARTIES } from "@/features/parties/api";
import { Crud } from "@/shared/components/Crud";
import { Tag } from "@/shared/components/Tag";
import { STATES } from "@/shared/constants/states";
import { useSession } from "@/shared/hooks/useSession";
import { money } from "@/shared/lib/format";
import type { Party } from "@/features/parties/types";
import type { Field } from "@/shared/components/Form";

export default function PartyList({ type }: { type: "customer" | "supplier" }) {
    const base = type === "customer" ? "/sales/customers" : "/purchases/suppliers";
    const { data: lists } = usePriceLists();
    const { can } = useSession();
    const showDues = type === "customer" || can("costs.view");
    const fields: Field[] = [
        { name: "name", label: "Name", required: true },
        { name: "phone", label: "Phone" },
        { name: "email", label: "Email", type: "email" },
        { name: "gstin", label: "GSTIN", hint: "15 characters, capitals" },
        { name: "state_code", label: "State", type: "select", options: STATES },
        { name: "payment_terms_days", label: "Credit days", type: "number" },
        { name: "credit_limit", label: "Credit limit (0 = none)", type: "number" },
        { name: "opening_balance", label: "Opening balance", type: "number" },
        ...(type === "customer"
            ? [
                  {
                      name: "price_list_id",
                      label: "Price list",
                      type: "select" as const,
                      options: (lists ?? []).map((l) => [l.id, l.name] as [number, string]),
                  },
              ]
            : []),
        { name: "address", label: "Address", type: "textarea" },
    ];
    return (
        <Crud
            title={type === "customer" ? "Customers" : "Suppliers"}
            path={PARTIES}
            filter={`type=${type}`}
            search="Search by name or phone"
            addLabel={`Add ${type}`}
            initial={{ type, payment_terms_days: 0, credit_limit: 0, opening_balance: 0 }}
            fields={fields}
            columns={[
                { head: "Name", cell: (r) => <Link href={`${base}/${r.id}`}>{r.name}</Link> },
                { head: "Phone", cell: (r) => r.phone || "-" },
                { head: "GSTIN", cell: (r) => (r.gstin ? <Tag>{r.gstin}</Tag> : "-") },
                ...(showDues
                    ? [
                          {
                              head: type === "customer" ? "They owe" : "You owe",
                              num: true,
                              cell: (r: Party) => (r.due < 0 ? `Advance ${money(-r.due)}` : money(r.due)),
                          },
                      ]
                    : []),
            ]}
        />
    );
}
