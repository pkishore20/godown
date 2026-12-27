"use client";
import { ACTIVITY } from "@/features/settings/api";
import { List } from "@/shared/components/List";
import { PageHead } from "@/shared/components/PageHead";
import type { ActivityRow } from "@/features/settings/types";

export default function ActivityScreen() {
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
                ]}
            />
        </>
    );
}
