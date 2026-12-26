"use client";
import { PageHead } from "@/shared/components/PageHead";
import { Table } from "@/shared/components/Table";

const KEYS = [
    ["Ctrl K", "Search and command bar"],
    ["?", "This list"],
    ["n then i", "New invoice"],
    ["n then q", "New quotation"],
    ["n then o", "New sales order"],
    ["n then p", "New purchase order"],
    ["n then t", "New item"],
    ["g then h", "Home"],
    ["g then i", "Items"],
    ["g then k", "Stock"],
    ["g then s", "Sales"],
    ["g then p", "Purchases"],
    ["g then a", "Accounts"],
    ["g then v", "Advisor"],
    ["g then r", "Reports"],
    ["g then g", "Settings"],
    ["Esc", "Close a dialog"],
].map(([keys, what]) => ({ id: keys, keys, what }));

export default function ShortcutsScreen() {
    return (
        <>
            <PageHead title="Shortcuts" note="Type them anywhere outside a text box." />
            <Shortlist />
        </>
    );
}

function Shortlist() {
    return (
        <Table
            rows={KEYS}
            columns={[
                { head: "Keys", cell: (r) => <kbd>{r.keys}</kbd> },
                { head: "Does", cell: (r) => r.what },
            ]}
        />
    );
}
