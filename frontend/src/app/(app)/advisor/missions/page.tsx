"use client";
import { api, useApi } from "@/lib/api";
import { day } from "@/lib/format";
import { useSession } from "@/components/session";
import { Crud, PageHead, Table, useAction } from "@/components/ui";

export default function Missions() {
  const { can } = useSession();
  const { data: users } = useApi<any[]>(can("approve") ? "missions/assignees" : null);
  const { data } = useApi<any[]>(can("approve") ? null : "missions");
  const { run } = useAction();
  const columns = [
    { head: "Mission", cell: (r: any) => r.title },
    { head: "Who", cell: (r: any) => r.assignee?.name ?? "Anyone" },
    { head: "Due", cell: (r: any) => day(r.due_date) },
    { head: "Progress", cell: (r: any) => <><progress value={r.progress} max={r.target} /> {r.progress}/{r.target}</> },
    { head: "Add", cell: (r: any) => <button disabled={r.progress >= r.target} onClick={(e) => { e.stopPropagation(); void run(() => api(`missions/${r.id}`, "PUT", { progress: r.progress + 1 })); }}>+1</button> },
  ];
  if (!can("approve")) return <><PageHead title="Team missions" /><Table rows={data} columns={columns} empty="No missions yet." /></>;
  return (
    <Crud title="Team missions" note="Small targets, like counting 10 shelves or collecting 5 dues." path="missions" addLabel="New mission" initial={{ target: 1, progress: 0 }}
      fields={[
        { name: "title", label: "Mission", required: true, wide: true },
        ...(users ? [{ name: "assignee_id", label: "Assign to", type: "select" as const, options: users.map((u) => [u.id, u.name] as [number, string]) }] : []),
        { name: "due_date", label: "Due date", type: "date" },
        { name: "target", label: "Target", type: "number", required: true },
        { name: "progress", label: "Done so far", type: "number" },
      ]} columns={columns} />
  );
}
