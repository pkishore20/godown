"use client";
import Link from "next/link";
import { useState } from "react";
import { downloadPath, ShareForm } from "@/features/reports/components/ShareForm";
import { useReports } from "@/features/reports/hooks/useReports";
import { Filter } from "@/shared/components/Filter";
import { Icon } from "@/shared/components/Icon";
import { List } from "@/shared/components/List";
import { Modal } from "@/shared/components/Modal";
import { PageHead } from "@/shared/components/PageHead";
import { useAction } from "@/shared/hooks/useAction";
import { useSession } from "@/shared/hooks/useSession";
import { api } from "@/shared/lib/api";
import { day } from "@/shared/lib/format";

type Saved = { id: number; report: string; name: string; format: string; size: number; created_at: string; user: { name: string } | null };

const size = (bytes: number) => (bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(2)} KB`);
const when = (v: string) => `${day(v)}, ${new Date(v).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}`;

export default function SavedReportsScreen() {
    const { data: kinds } = useReports();
    const [filter, setFilter] = useState<Record<string, string>>({});
    const [sharing, setSharing] = useState<Saved | null>(null);
    const { run } = useAction();
    const { can } = useSession();
    const title = (key: string) => kinds?.find((k) => k.key === key)?.title ?? key;
    return (
        <>
            <PageHead title="Saved reports">
                {can("reports.create") && (
                    <Link className="button primary" href="/reports/generate">
                        Generate report
                    </Link>
                )}
            </PageHead>
            <List<Saved>
                path={`reports/saved?report=${filter.report ?? ""}`}
                empty="No saved reports yet. Generate the first one."
                tools={
                    <Filter
                        groups={[{ key: "report", text: "Report type", options: (kinds ?? []).map((k) => ({ value: k.key, text: k.title })) }]}
                        value={filter}
                        onApply={setFilter}
                    />
                }
                columns={[
                    { head: "Report type", sort: "report", cell: (r) => title(r.report) },
                    { head: "Report name", sort: "name", cell: (r) => r.name },
                    { head: "Format", sort: "format", cell: (r) => r.format.toUpperCase() },
                    { head: "Size", sort: "size", cell: (r) => size(r.size) },
                    { head: "Generated on", sort: "date", cell: (r) => when(r.created_at) },
                    { head: "By", cell: (r) => r.user?.name ?? "-" },
                    {
                        head: "Actions",
                        cell: (r) => (
                            <span className="icons">
                                {can("reports.export") && (
                                    <>
                                        <a className="button" href={downloadPath(r.id)} download aria-label={`Download ${r.name}`} title="Download">
                                            <Icon d="M12 3v12m-5-5 5 5 5-5M4 21h16" />
                                        </a>
                                        <button aria-label={`Share ${r.name}`} title="Share" onClick={() => setSharing(r)}>
                                            <Icon d="M8.6 10.6l6.8-3.9M8.6 13.4l6.8 3.9M6 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 22a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" />
                                        </button>
                                    </>
                                )}
                                {can("reports.delete") && (
                                    <button
                                        aria-label={`Delete ${r.name}`}
                                        title="Delete"
                                        onClick={() =>
                                            window.confirm(`Delete ${r.name}?`) && run(() => api(`reports/saved/${r.id}`, "DELETE"), "Report deleted")
                                        }
                                    >
                                        <Icon d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6" />
                                    </button>
                                )}
                            </span>
                        ),
                    },
                ]}
            />
            {sharing && (
                <Modal title="Share report" onClose={() => setSharing(null)}>
                    <ShareForm report={sharing} onDone={() => setSharing(null)} />
                </Modal>
            )}
        </>
    );
}
