"use client";
import { useState, type FormEvent } from "react";
import { Modal } from "@/shared/components/Modal";
import { PageHead } from "@/shared/components/PageHead";
import { State } from "@/shared/components/State";
import { Table } from "@/shared/components/Table";
import { useAction } from "@/shared/hooks/useAction";
import { useApi } from "@/shared/hooks/useApi";
import { api } from "@/shared/lib/api";

type CustomRole = { id?: number; name: string; permissions: string[]; users_count?: number; /** Set for a built-in role. */ key?: string };
type AccessModule = { key: string; name: string; actions: string[] };
type Roles = {
    builtin: { key: string; name: string; permissions: string[]; changed: boolean }[];
    custom: CustomRole[];
    modules: AccessModule[];
    extras: Record<string, string>;
};

const ACTIONS: [string, string][] = [
    ["view", "List & show"],
    ["create", "Create"],
    ["edit", "Update"],
    ["delete", "Delete"],
    ["export", "Export"],
    ["analytics", "Analytics"],
    ["activity", "Activity log"],
];

/** "Sales: List & show, Create; Items: List & show" */
const summary = (permissions: string[], data: Roles) =>
    [
        ...data.modules.flatMap((m) => {
            const has = ACTIONS.filter(([a]) => permissions.includes(`${m.key}.${a}`));
            if (!has.length) return [];
            return [`${m.name}: ${has.length === m.actions.length ? "all" : has.map(([, text]) => text).join(", ")}`];
        }),
        ...Object.entries(data.extras).flatMap(([p, text]) => (permissions.includes(p) ? [text] : [])),
    ].join("; ");

/** Any right on a module needs Show. Reports are the exception, as on the server. */
const needs = (permission: string) => {
    const [module, action] = permission.split(".");
    return module !== "reports" && ACTIONS.some(([a]) => a === action) ? `${module}.view` : permission;
};

function RoleForm({ role, data, onDone }: { role: CustomRole; data: Roles; onDone: () => void }) {
    const [name, setName] = useState(role.name);
    const [ticked, setTicked] = useState(role.permissions);
    const { busy, run } = useAction();
    const rights = (m: AccessModule) => m.actions.map((a) => `${m.key}.${a}`);
    const all = data.modules.flatMap(rights);
    const toggle = (permissions: string[], on: boolean) => {
        const next = on
            ? [...ticked, ...permissions, ...permissions.map(needs)]
            : // Unticking Show takes the rest of that module with it.
              ticked.filter((p) => !permissions.includes(p) && !permissions.includes(needs(p)));
        setTicked([...new Set(next)]);
    };
    const save = async (e: FormEvent) => {
        e.preventDefault();
        const body = { name, permissions: ticked };
        const path = role.key ? `settings/roles/builtin/${role.key}` : role.id ? `settings/roles/${role.id}` : "settings/roles";
        // A save answers with nothing for a built-in role, so success is noted here.
        const saved = await run(async () => (await api(path, role.key || role.id ? "PUT" : "POST", body), true), "Role saved");
        if (saved) onDone();
    };
    const box = (permissions: string[], label: string) => (
        <input
            type="checkbox"
            aria-label={label}
            checked={permissions.every((p) => ticked.includes(p))}
            onChange={(e) => toggle(permissions, e.target.checked)}
        />
    );
    return (
        <form onSubmit={save}>
            <label className="field">
                <span>Role name</span>
                <input required maxLength={60} disabled={!!role.key} value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <div className="table-wrap">
                <table className="table perms">
                    <thead>
                        <tr>
                            <th>Module</th>
                            <th>All</th>
                            {ACTIONS.map(([a, text]) => (
                                <th key={a}>{text}</th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <td>All modules</td>
                            <td data-label="All">{box(all, "Everything on all modules")}</td>
                            {ACTIONS.map(([a, text]) => (
                                <td key={a} data-label={text}>
                                    {box(all.filter((p) => p.endsWith(`.${a}`)), `${text} on all modules`)}
                                </td>
                            ))}
                        </tr>
                        {data.modules.map((m) => (
                            <tr key={m.key}>
                                <td>{m.name}</td>
                                <td data-label="All">{box(rights(m), `${m.name}: everything`)}</td>
                                {ACTIONS.map(([a, text]) => (
                                    <td key={a} data-label={text}>
                                        {m.actions.includes(a) ? box([`${m.key}.${a}`], `${m.name}: ${text}`) : <span className="muted">-</span>}
                                    </td>
                                ))}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            <fieldset className="checks">
                <legend>Also allow</legend>
                {Object.entries(data.extras).map(([p, text]) => (
                    <label key={p}>
                        {box([p], text)} {text}
                    </label>
                ))}
            </fieldset>
            <div className="dialog-actions">
                <button type="button" onClick={onDone}>
                    Cancel
                </button>
                <button className="primary" disabled={busy || !ticked.length}>
                    Save role
                </button>
            </div>
        </form>
    );
}

export default function AccessScreen() {
    const { data, error } = useApi<Roles>("settings/roles");
    const [editing, setEditing] = useState<CustomRole | null>(null);
    const { run } = useAction();
    return (
        <>
            <PageHead title="Roles & access">
                <button className="primary" onClick={() => setEditing({ name: "", permissions: [] })}>
                    New role
                </button>
            </PageHead>
            {!data ? (
                <State error={error} loading />
            ) : (
                <>
                    {data.custom.length > 0 && (
                        <div style={{ marginBottom: 16 }}>
                            <Table<CustomRole>
                                rows={data.custom}
                                columns={[
                                    { head: "Role", cell: (r) => r.name },
                                    { head: "Can use", cell: (r) => summary(r.permissions, data) },
                                    { head: "Users", num: true, cell: (r) => r.users_count },
                                    {
                                        head: "Actions",
                                        cell: (r) => (
                                            <span className="actions">
                                                <button onClick={() => setEditing(r)}>Edit</button>
                                                <button
                                                    className="danger"
                                                    onClick={() =>
                                                        window.confirm(`Delete the role ${r.name}?`) &&
                                                        run(() => api(`settings/roles/${r.id}`, "DELETE"), "Role deleted")
                                                    }
                                                >
                                                    Delete
                                                </button>
                                            </span>
                                        ),
                                    },
                                ]}
                            />
                        </div>
                    )}
                    <Table<Roles["builtin"][number]>
                        rows={data.builtin}
                        columns={[
                            { head: "Role", cell: (r) => r.name },
                            { head: "Can use", cell: (r) => (r.key === "owner" ? "Everything, including users and roles" : summary(r.permissions, data)) },
                            {
                                head: "Actions",
                                cell: (r) =>
                                    r.key !== "owner" && (
                                        <span className="actions">
                                            <button onClick={() => setEditing({ key: r.key, name: r.name, permissions: r.permissions })}>Edit</button>
                                            <button onClick={() => setEditing({ name: "", permissions: r.permissions })}>Copy</button>
                                            {r.changed && (
                                                <button
                                                    onClick={() =>
                                                        window.confirm(`Put the role ${r.name} back to its standard rights?`) &&
                                                        run(() => api(`settings/roles/builtin/${r.key}`, "DELETE"), "Role reset")
                                                    }
                                                >
                                                    Reset
                                                </button>
                                            )}
                                        </span>
                                    ),
                            },
                        ]}
                    />
                </>
            )}
            {editing && data && (
                <Modal wide title={editing.id || editing.key ? `Edit ${editing.name}` : "New role"} onClose={() => setEditing(null)}>
                    <RoleForm role={editing} data={data!} onDone={() => setEditing(null)} />
                </Modal>
            )}
        </>
    );
}
