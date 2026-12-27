"use client";
import { MISSIONS, setMissionProgress } from "@/features/advisor/api";
import { useAssignees, useMissions } from "@/features/advisor/hooks/useAdvisor";
import { Crud } from "@/shared/components/Crud";
import { PageHead } from "@/shared/components/PageHead";
import { Table, type Column } from "@/shared/components/Table";
import { useAction } from "@/shared/hooks/useAction";
import { useSession } from "@/shared/hooks/useSession";
import { day } from "@/shared/lib/format";
import type { Mission } from "@/features/advisor/types";

export default function MissionsScreen() {
    const { can } = useSession();
    const { data: users } = useAssignees(can("approve"));
    const { data } = useMissions(!can("approve"));
    const { run } = useAction();
    const columns: Column<Mission>[] = [
        { head: "Mission", cell: (r) => r.title },
        { head: "Who", cell: (r) => r.assignee?.name ?? "Anyone" },
        { head: "Due", cell: (r) => day(r.due_date) },
        {
            head: "Progress",
            cell: (r) => (
                <>
                    <progress value={r.progress} max={r.target} /> {r.progress}/{r.target}
                </>
            ),
        },
        {
            head: "Add",
            cell: (r) => (
                <button
                    disabled={r.progress >= r.target}
                    onClick={(e) => {
                        e.stopPropagation();
                        void run(() => setMissionProgress(r.id, r.progress + 1));
                    }}
                >
                    +1
                </button>
            ),
        },
    ];
    if (!can("approve"))
        return (
            <>
                <PageHead title="Team missions" />
                <Table name="My missions" rows={data} columns={columns} empty="No missions yet." />
            </>
        );
    return (
        <Crud
            title="Team missions"
            note="Small targets, like counting 10 shelves or collecting 5 dues."
            path={MISSIONS}
            addLabel="New mission"
            initial={{ target: 1, progress: 0 }}
            fields={[
                { name: "title", label: "Mission", required: true, wide: true },
                ...(users
                    ? [
                          {
                              name: "assignee_id",
                              label: "Assign to",
                              type: "select" as const,
                              options: users.map((u) => [u.id, u.name] as [number, string]),
                          },
                      ]
                    : []),
                { name: "due_date", label: "Due date", type: "date" },
                { name: "target", label: "Target", type: "number", required: true },
                { name: "progress", label: "Done so far", type: "number" },
            ]}
            columns={columns}
        />
    );
}
