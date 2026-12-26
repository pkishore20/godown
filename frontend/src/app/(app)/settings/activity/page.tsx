"use client";
import { List, PageHead } from "@/components/ui";

export default function Activity() {
  return (
    <>
      <PageHead title="Activity log" note="Who did what. Entries cannot be edited." />
      <List<any> path="settings/activity" columns={[
        { head: "When", cell: (r) => new Date(r.created_at).toLocaleString("en-IN") },
        { head: "Who", cell: (r) => r.user?.name ?? "System" },
        { head: "Action", cell: (r) => r.action },
        { head: "Details", cell: (r) => r.summary },
      ]} />
    </>
  );
}
