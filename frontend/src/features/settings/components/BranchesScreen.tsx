"use client";
import { BRANCHES } from "@/features/stock/api";
import { Crud } from "@/shared/components/Crud";
import { Tag } from "@/shared/components/Tag";

export default function BranchesScreen() {
    return (
        <Crud
            title="Branches"
            path={BRANCHES}
            addLabel="Add branch"
            fields={[
                { name: "name", label: "Name", required: true },
                { name: "code", label: "Short code", required: true },
                { name: "address", label: "Address", type: "textarea" },
            ]}
            columns={[
                { head: "Name", cell: (r) => r.name },
                { head: "Code", cell: (r) => <Tag>{r.code}</Tag> },
                { head: "Address", cell: (r) => r.address || "-" },
            ]}
        />
    );
}
