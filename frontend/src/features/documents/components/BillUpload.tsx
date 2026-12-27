"use client";
import { useState } from "react";
import { problemWith, readBill, ACCEPTS } from "@/features/documents/lib/readBill";

/** Choose the supplier's bill; its text is handed back to fill the form with. */
export default function BillUpload({ onText }: { onText: (text: string) => string[] }) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [notes, setNotes] = useState<string[]>([]);

    const read = async (file: File) => {
        setNotes([]);
        const problem = problemWith(file);
        setError(problem ?? "");
        if (problem) return;
        setBusy(true);
        try {
            setNotes(onText(await readBill(file)));
        } catch {
            setError("This file could not be read. Enter the bill by hand.");
        } finally {
            setBusy(false);
        }
    };

    return (
        <section className="card upload">
            <label className="field">
                <span>Upload the supplier&apos;s bill</span>
                <input
                    type="file"
                    accept={ACCEPTS.join(",")}
                    disabled={busy}
                    onChange={(e) => {
                        const file = e.target.files?.[0];
                        // The same file can be chosen again.
                        e.target.value = "";
                        if (file) void read(file);
                    }}
                />
                <small>PDF, JPG or PNG, up to 2 MB. It fills the form below; check it, then save. The file is not stored.</small>
            </label>
            <p>
                <a href="/sample-bill.pdf" download>
                    Download a sample bill
                </a>{" "}
                <small>to try the upload or to see the layout that reads best.</small>
            </p>
            <div role="status">
                {busy && <p className="muted">Reading the bill… a photo can take half a minute.</p>}
                {error && <p className="bad">{error}</p>}
                {notes.length > 0 && (
                    <ul>
                        {notes.map((n) => (
                            <li key={n}>{n}</li>
                        ))}
                    </ul>
                )}
            </div>
        </section>
    );
}
