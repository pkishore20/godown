"use client";
import { useState, type ReactNode } from "react";
import { Form, type Field } from "@/shared/components/Form";
import { FormPage, useFormPage } from "@/shared/components/FormPage";
import { List } from "@/shared/components/List";
import { Modal } from "@/shared/components/Modal";
import { PageHead } from "@/shared/components/PageHead";
import { State } from "@/shared/components/State";
import { Table, type Column } from "@/shared/components/Table";
import { useApi } from "@/shared/hooks/useApi";
import { api } from "@/shared/lib/api";

/** Newest first, as every list is. */
const newest = (rows?: any[]) => rows && [...rows].sort((a, b) => b.id - a.id);

/** List plus add/edit dialog for simple records. */
export function Crud({
    title,
    note,
    path,
    fields,
    columns,
    addLabel,
    paged,
    initial = {},
    filter,
    canAdd = true,
    canEdit = true,
    asPage,
    above,
    children,
}: {
    title: string;
    note?: string;
    path: string;
    fields: Field[];
    columns: Column<any>[];
    addLabel: string;
    /** The list is long: page, search and sort it on the server. */
    paged?: boolean;
    initial?: Record<string, any>;
    filter?: string;
    canAdd?: boolean;
    canEdit?: boolean;
    /** The form takes over the screen instead of opening as a popup; the first column opens a row. */
    asPage?: boolean;
    /** What else is on the screen, over and under the list. Both give way to a full-page form. */
    above?: ReactNode;
    children?: ReactNode;
}) {
    const [popup, setPopup] = useState<Record<string, any> | null>(null);
    const [page, openPage, closePage] = useFormPage<Record<string, any>>();
    const editing = asPage ? page : popup;
    const setEditing = asPage ? openPage : setPopup;
    const close = () => (asPage ? closePage() : setPopup(null));
    const url = filter ? `${path}?${filter}` : path;
    const { data, error } = useApi<any>(paged ? null : url);
    const edit: Column<any> = {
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
    };
    const opens: Column<any>[] = columns.map((c, i) =>
        i
            ? c
            : {
                  ...c,
                  cell: (r) => (
                      <button type="button" className="open" onClick={() => setEditing(r)}>
                          {c.cell(r)}
                      </button>
                  ),
              },
    );
    const all = !canEdit ? columns : asPage ? opens : [...columns, edit];
    const heading = editing?.id ? `Edit ${editing.name ?? editing.title ?? ""}` : addLabel;
    const form = editing && (
        <Form
            fields={fields}
            initial={editing}
            submit="Save"
            onSubmit={async (v) => {
                await api(editing.id ? `${path}/${editing.id}` : path, editing.id ? "PUT" : "POST", { ...initial, ...v });
                close();
            }}
        />
    );
    if (asPage && form)
        return (
            <FormPage title={heading} onClose={close}>
                {form}
            </FormPage>
        );
    return (
        <>
            <PageHead title={title} note={note}>
                {canAdd && (
                    <button className="primary" onClick={() => setEditing(initial)}>
                        {addLabel}
                    </button>
                )}
            </PageHead>
            {above}
            {paged ? (
                <List path={url} columns={all} />
            ) : error ? (
                <State error={error} />
            ) : (
                <Table name={title} rows={newest(data?.data ?? data)} columns={all} />
            )}
            {form && (
                <Modal title={heading} onClose={close}>
                    {form}
                </Modal>
            )}
            {children}
        </>
    );
}
