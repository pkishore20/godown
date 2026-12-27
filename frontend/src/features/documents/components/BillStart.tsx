"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Icon } from "@/shared/components/Icon";
import { PageHead } from "@/shared/components/PageHead";

const WAYS = [
    {
        add: "upload",
        title: "Upload Bill",
        note: "The form is filled from the document",
        icon: "M4 20L15 9M14 6l4 4M18 3v3M16.5 4.5h3M6 5v3M4.5 6.5h3M20 14v3M18.5 15.5h3",
        points: [
            "Supplier, bill number and dates read automatically",
            "Item lines and amounts filled in for you",
            "Matched against your suppliers and items",
            "You check everything before anything is saved",
        ],
        go: "Upload a bill",
    },
    {
        add: "manual",
        title: "Enter Manually",
        note: "Type the bill in yourself",
        icon: "M4 20h4L19 9l-4-4L4 16zM13 7l4 4",
        points: ["A blank form with your items and taxes", "Scan a barcode to add an item", "Totals shown while you type"],
        go: "Start entering",
    },
];

/** The first step of a new bill: from the supplier's document, or typed in. */
export default function BillStart() {
    const params = useSearchParams();
    /** Keeps what the page was opened with, such as the supplier. */
    const to = (add: string) => `?${new URLSearchParams([...params, ["add", add]])}`;
    return (
        <>
            <PageHead title="Add bill" />
            <section className="card bill-start">
                <h2>How would you like to add this bill?</h2>
                <p>A bill records what a supplier has charged you, so it can be followed until it is paid. Upload the supplier&apos;s bill to fill the form, or enter it yourself.</p>
                <div className="ways">
                    {WAYS.map((w) => (
                        <Link key={w.add} href={to(w.add)} className={w.add === "upload" ? "way best" : "way"}>
                            {w.add === "upload" && <em>★ Recommended</em>}
                            <div>
                                <span aria-hidden>
                                    <Icon d={w.icon} />
                                </span>
                                <div>
                                    <h3>{w.title}</h3>
                                    <small>{w.note}</small>
                                </div>
                            </div>
                            <ul>
                                {w.points.map((p) => (
                                    <li key={p}>{p}</li>
                                ))}
                            </ul>
                            <b>{w.go} →</b>
                        </Link>
                    ))}
                </div>
                <div className="note">
                    <Icon d="M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6zM8.500 12l2.500 2.500 4.500-5" />
                    <p>An uploaded file is read on your own device. It is not sent or stored, and no bill is created until you check the form and save.</p>
                </div>
            </section>
        </>
    );
}
