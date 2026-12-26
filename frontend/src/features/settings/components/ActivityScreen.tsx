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
                    { head: "When", cell: (r) => new Date(r.created_at).toLocaleString("en-IN") },
                    { head: "Who", cell: (r) => r.user?.name ?? "System" },
                    { head: "Action", cell: (r) => r.action },
                    { head: "Details", cell: (r) => r.summary },
                ]}
            />
        </>
    );
}
