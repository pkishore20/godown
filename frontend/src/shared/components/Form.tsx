"use client";
import { useState, type FormEvent, type ReactNode } from "react";
import { useAction } from "@/shared/hooks/useAction";

export type Field = {
    name: string;
    label: string;
    type?: "text" | "number" | "email" | "password" | "date" | "textarea" | "select" | "checkbox";
    options?: [string | number, string][];
    required?: boolean;
    hint?: string;
    /** Shown in place of the hint, in red, and marks the box as wrong. */
    error?: string;
    wide?: boolean;
};

export function Input({ field, value, onChange }: { field: Field; value: any; onChange: (v: any) => void }) {
    const { type = "text", name, required } = field;
    const common = { id: name, name, required, "aria-invalid": field.error ? true : undefined };
    return (
        <label className={`field ${field.wide || type === "textarea" ? "wide" : ""} ${type === "checkbox" ? "check" : ""}`}>
            <span>
                {field.label}
                {required && " *"}
            </span>
            {type === "select" ? (
                <select {...common} value={value ?? ""} onChange={(e) => onChange(e.target.value)}>
                    <option value="">Choose…</option>
                    {field.options?.map(([v, l]) => (
                        <option key={v} value={v}>
                            {l}
                        </option>
                    ))}
                </select>
            ) : type === "textarea" ? (
                <textarea {...common} rows={3} value={value ?? ""} onChange={(e) => onChange(e.target.value)} />
            ) : type === "checkbox" ? (
                <input {...common} type="checkbox" checked={!!value} onChange={(e) => onChange(e.target.checked)} />
            ) : (
                <input
                    {...common}
                    type={type}
                    step={type === "number" ? "any" : undefined}
                    inputMode={type === "number" ? "decimal" : undefined}
                    value={value ?? ""}
                    onChange={(e) => onChange(e.target.value)}
                />
            )}
            {field.error ? <small className="bad">{field.error}</small> : field.hint && <small className="muted">{field.hint}</small>}
        </label>
    );
}

const clean = (values: Record<string, any>, fields: Field[]) => {
    const out: Record<string, any> = { ...values };
    for (const f of fields) {
        if (out[f.name] === "") out[f.name] = f.type === "number" ? undefined : null;
    }
    return out;
};

/** A form described by its fields. */
export function Form({
    fields,
    initial = {},
    submit,
    onSubmit,
    children,
}: {
    fields: Field[];
    initial?: Record<string, any>;
    submit: string;
    onSubmit: (values: Record<string, any>) => Promise<unknown>;
    children?: ReactNode;
}) {
    const [values, setValues] = useState<Record<string, any>>(initial);
    const { busy, run } = useAction();
    const send = (e: FormEvent) => {
        e.preventDefault();
        void run(() => onSubmit(clean(values, fields)), "Saved");
    };
    return (
        <form className="form" onSubmit={send}>
            {fields.map((f) => (
                <Input key={f.name} field={f} value={values[f.name]} onChange={(v) => setValues((s) => ({ ...s, [f.name]: v }))} />
            ))}
            {children}
            <div className="wide">
                <button className="primary" disabled={busy}>
                    {busy ? "Saving…" : submit}
                </button>
            </div>
        </form>
    );
}
