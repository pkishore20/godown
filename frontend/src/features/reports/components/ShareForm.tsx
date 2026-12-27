"use client";
import { useState, type FormEvent } from "react";
import { useAction } from "@/shared/hooks/useAction";
import { api } from "@/shared/lib/api";

const TYPES: Record<string, string> = {
    csv: "text/csv",
    xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    pdf: "application/pdf",
};

export type Shared = { id: number; name: string; format: string };

export const downloadPath = (id: number) => `/api/v1/reports/saved/${id}/download`;

/** Sends a saved report by email from the server, or through WhatsApp from this device. */
export function ShareForm({ report, onDone }: { report: Shared; onDone: () => void }) {
    const [by, setBy] = useState<"email" | "whatsapp">("email");
    const [email, setEmail] = useState("");
    const [phone, setPhone] = useState("");
    const { busy, run } = useAction();
    const file = `${report.name}.${report.format}`;

    const mail = async (e: FormEvent) => {
        e.preventDefault();
        if (await run(() => api(`reports/saved/${report.id}/share`, "POST", { email }), "Report sent")) onDone();
    };

    /** WhatsApp takes no file through a link, so the file goes through the share sheet, or is downloaded to attach. */
    const whatsapp = async (e: FormEvent) => {
        e.preventDefault();
        const type = TYPES[report.format];
        const sheet = !phone && navigator.canShare?.({ files: [new File(["x"], file, { type })] });
        if (sheet) {
            try {
                const blob = await (await fetch(downloadPath(report.id), { credentials: "include" })).blob();
                await navigator.share({ files: [new File([blob], file, { type })], title: report.name });
                onDone();
            } catch {
                // The user closed the share sheet.
            }
            return;
        }
        // Both happen straight from the click, so the browser does not block the new tab.
        const digits = phone.replace(/\D/g, "");
        const number = digits.length === 10 ? `91${digits}` : digits;
        window.open(`https://wa.me/${number}?text=${encodeURIComponent(`Report: ${report.name}`)}`, "_blank", "noopener");
        const link = document.createElement("a");
        link.href = downloadPath(report.id);
        link.download = file;
        link.click();
        onDone();
    };

    return (
        <div className="share">
            <div className="chips" role="group" aria-label="Share by">
                {(["email", "whatsapp"] as const).map((way) => (
                    <button key={way} type="button" aria-pressed={by === way} onClick={() => setBy(way)}>
                        {way === "email" ? "Email" : "WhatsApp"}
                    </button>
                ))}
            </div>
            <form onSubmit={by === "email" ? mail : whatsapp}>
                {by === "email" ? (
                    <>
                        <p>Enter the email address to send {file} to</p>
                        <input type="email" required autoFocus aria-label="Email address" placeholder="Enter email address" value={email} onChange={(e) => setEmail(e.target.value)} />
                    </>
                ) : (
                    <>
                        <p>Enter the WhatsApp number, or leave it empty to choose the chat yourself</p>
                        <input type="tel" autoFocus aria-label="WhatsApp number" placeholder="10-digit mobile number" value={phone} onChange={(e) => setPhone(e.target.value)} />
                        <p className="muted">If {file} is downloaded to this device, attach it in the chat that opens.</p>
                    </>
                )}
                <div className="dialog-actions">
                    <button type="button" onClick={onDone}>
                        Cancel
                    </button>
                    <button className="primary" disabled={busy}>
                        Share
                    </button>
                </div>
            </form>
        </div>
    );
}
