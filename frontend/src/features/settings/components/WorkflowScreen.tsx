import Link from "next/link";
import { PageHead } from "@/shared/components/PageHead";

const FLOWS: [string, [string, string][]][] = [
    [
        "Selling",
        [
            ["Quotation", "/sales/quotation"],
            ["Sales order", "/sales/sales_order"],
            ["Pick & pack", "/sales/pick-pack"],
            ["Delivery challan", "/sales/delivery_challan"],
            ["Invoice", "/sales/invoice"],
            ["Payment", "/sales/payments"],
            ["Return / credit note", "/sales/credit_note"],
        ],
    ],
    [
        "Buying",
        [
            ["Reorder list", "/purchases/reorder"],
            ["Purchase order", "/purchases/purchase_order"],
            ["Goods receipt", "/purchases/goods_receipt"],
            ["Bill", "/purchases/bill"],
            ["Bill matching", "/purchases/matching"],
            ["Payment", "/purchases/payments"],
            ["Debit note", "/purchases/debit_note"],
        ],
    ],
    [
        "Daily",
        [
            ["Count stock", "/stock/counts"],
            ["Close day", "/advisor/close-day"],
            ["Act on decisions", "/advisor"],
        ],
    ],
    [
        "Month end",
        [
            ["Match receipts", "/accounts/collections"],
            ["Check GST", "/accounts/gst"],
            ["Export to Tally", "/accounts/tally"],
        ],
    ],
];

export default function WorkflowScreen() {
    return (
        <>
            <PageHead title="Workflow map" note="What comes after what." />
            {FLOWS.map(([name, steps]) => (
                <section key={name} className="card">
                    <h2>{name}</h2>
                    <div className="steps">
                        {steps.map(([t, h], i) => (
                            <span key={t} className="steps">
                                {i > 0 && <span className="arrow">→</span>}
                                <Link className="button" href={h}>
                                    {t}
                                </Link>
                            </span>
                        ))}
                    </div>
                </section>
            ))}
        </>
    );
}
