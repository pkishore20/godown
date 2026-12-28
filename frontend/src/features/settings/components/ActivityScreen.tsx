"use client";
import { useState } from "react";
import { ACTIVITY } from "@/features/settings/api";
import { ChangesModal } from "@/shared/components/ChangesModal";
import { List } from "@/shared/components/List";
import { PageHead } from "@/shared/components/PageHead";
import type { ActivityRow } from "@/features/settings/types";

export default function ActivityScreen() {
    const [shown, setShown] = useState<ActivityRow["changes"] | null>(null);
    return (
        <>
            <PageHead title="Activity log" note="Who did what. Entries cannot be edited." />
            <List<ActivityRow>
                path={ACTIVITY}
                columns={[
                    { head: "When", sort: "date", cell: (r) => new Date(r.created_at).toLocaleString("en-IN") },
                    { head: "Who", sort: "user", cell: (r) => r.user?.name ?? "System" },
                    { head: "Action", sort: "action", cell: (r) => r.action },
                    { head: "Details", sort: "summary", cell: (r) => r.summary },
                    {
                        head: "Changes",
                        cell: (r) =>
                            r.changes?.length ? (
                                <button type="button" className="link-btn" onClick={() => setShown(r.changes)}>
                                    View details
                                </button>
                            ) : (
                                "-"
                            ),
                    },
                ]}
            />
            {shown && <ChangesModal changes={shown} onClose={() => setShown(null)} />}
        </>
    );
}
