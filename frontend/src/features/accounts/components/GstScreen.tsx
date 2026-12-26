"use client";
import { useGst } from "@/features/accounts/hooks/useAccounts";
import { PageHead } from "@/shared/components/PageHead";
import { State } from "@/shared/components/State";
import { Table } from "@/shared/components/Table";
import { Tag } from "@/shared/components/Tag";
import { usePeriod } from "@/shared/hooks/usePeriod";
import { day, money, qty } from "@/shared/lib/format";
import type { GstInvoice, TaxSplit } from "@/features/accounts/types";

const split = [
    { head: "Taxable", num: true, cell: (r: TaxSplit) => money(r.taxable) },
    { head: "CGST", num: true, cell: (r: TaxSplit) => money(r.cgst) },
    { head: "SGST", num: true, cell: (r: TaxSplit) => money(r.sgst) },
    { head: "IGST", num: true, cell: (r: TaxSplit) => money(r.igst) },
];
const invoices = [
    { head: "Number", cell: (r: GstInvoice) => <Tag>{r.number}</Tag> },
    { head: "Date", cell: (r: GstInvoice) => day(r.date) },
    { head: "Party", cell: (r: GstInvoice) => r.party },
    { head: "GSTIN", cell: (r: GstInvoice) => r.gstin || "-" },
    ...split,
];

export default function GstScreen() {
    const { query, picker } = usePeriod();
    const { data: d, error } = useGst(query);
    const download = () => {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([JSON.stringify(d, null, 2)], { type: "application/json" }));
        a.download = "gst-summary.json";
        a.click();
        URL.revokeObjectURL(a.href);
    };
    return (
        <>
            <PageHead title="GST returns" note="Summaries to check and file. Verify with your accountant before filing.">
                {picker}
                <button disabled={!d} onClick={download}>
                    Download data
                </button>
            </PageHead>
            {!d ? (
                <State error={error} loading />
            ) : (
                <>
                    <h2>GSTR-3B</h2>
                    <Table
                        rows={[
                            { id: 1, name: "Outward supplies", ...d.gstr3b.outward },
                            { id: 2, name: "Input tax credit", ...d.gstr3b.itc },
                            { id: 3, name: "Tax to pay", taxable: 0, ...d.gstr3b.payable },
                        ]}
                        columns={[{ head: "Section", cell: (r) => r.name }, ...split]}
                    />
                    <h2>GSTR-1: business customers (B2B)</h2>
                    <Table rows={d.gstr1.b2b} columns={invoices} empty="No B2B invoices in this period." />
                    <h2>Consumers (B2C total)</h2>
                    <Table rows={[{ id: 1, ...d.gstr1.b2c }]} columns={split} />
                    <h2>Credit notes</h2>
                    <Table rows={d.gstr1.credit_notes} columns={invoices} empty="No credit notes in this period." />
                    <h2>HSN summary</h2>
                    <Table
                        rows={d.gstr1.hsn}
                        columns={[
                            { head: "HSN", cell: (r) => r.hsn },
                            { head: "Rate %", num: true, cell: (r) => r.tax_rate },
                            { head: "Qty", num: true, cell: (r) => qty(r.qty) },
                            { head: "Taxable", num: true, cell: (r) => money(r.taxable) },
                            { head: "Tax", num: true, cell: (r) => money(r.tax) },
                        ]}
                    />
                </>
            )}
        </>
    );
}
