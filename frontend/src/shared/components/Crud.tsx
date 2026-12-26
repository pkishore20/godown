"use client";
import { useState } from "react";
import { Form, type Field } from "@/shared/components/Form";
import { List } from "@/shared/components/List";
import { Modal } from "@/shared/components/Modal";
import { PageHead } from "@/shared/components/PageHead";
import { State } from "@/shared/components/State";
import { Table, type Column } from "@/shared/components/Table";
import { useApi } from "@/shared/hooks/useApi";
import { api } from "@/shared/lib/api";

/** List plus add/edit dialog for simple records. */
export function Crud({
    title,
    note,
    path,
    fields,
    columns,
    addLabel,
    search,
    initial = {},
    filter,
}: {
    title: string;
    note?: string;
    path: string;
    fields: Field[];
    columns: Column<any>[];
    addLabel: string;
    search?: string;
    initial?: Record<string, any>;
    filter?: string;
}) {
    const [editing, setEditing] = useState<Record<string, any> | null>(null);
    const url = filter ? `${path}?${filter}` : path;
    const { data, error } = useApi<any>(search ? null : url);
    const all: Column<any>[] = [
        ...columns,
        {
            head: "Actions",
            cell: (r) => (
                <button
                    onClick={(e) => {
                        e.stopPropagation();
                        setEditing(r);
                    }}
                >
                    Edit
                </button>
            ),
        },
    ];
    return (
        <>
            <PageHead title={title} note={note}>
                <button className="primary" onClick={() => setEditing(initial)}>
                    {addLabel}
                </button>
            </PageHead>
            {search ? (
                <List path={url} columns={all} search={search} />
            ) : error ? (
                <State error={error} />
            ) : (
                <Table rows={data?.data ?? data} columns={all} />
            )}
            {editing && (
                <Modal title={editing.id ? `Edit ${editing.name ?? editing.title ?? ""}` : addLabel} onClose={() => setEditing(null)}>
                    <Form
                        fields={fields}
                        initial={editing}
                        submit="Save"
                        onSubmit={async (v) => {
                            await api(editing.id ? `${path}/${editing.id}` : path, editing.id ? "PUT" : "POST", { ...initial, ...v });
                            setEditing(null);
                        }}
                    />
                </Modal>
            )}
        </>
    );
}
