"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { api, refresh, useApi, type Page } from "@/lib/api";
import { label, money } from "@/lib/format";

export function PageHead({ title, note, children }: { title: string; note?: ReactNode; children?: ReactNode }) {
  return (
    <header className="page-head">
      <div>
        <h1>{title}</h1>
        {note && <p className="muted">{note}</p>}
      </div>
      {children && <div className="actions">{children}</div>}
    </header>
  );
}

export function toast(message: string, bad = false) {
  window.dispatchEvent(new CustomEvent("toast", { detail: { message, bad } }));
}

export function Toaster() {
  const [items, setItems] = useState<{ id: number; message: string; bad: boolean }[]>([]);
  useEffect(() => {
    const on = (e: Event) => {
      const t = { id: Date.now() + Math.random(), ...(e as CustomEvent).detail };
      setItems((l) => [...l, t]);
      setTimeout(() => setItems((l) => l.filter((x) => x.id !== t.id)), t.bad ? 7000 : 3500);
    };
    window.addEventListener("toast", on);
    return () => window.removeEventListener("toast", on);
  }, []);
  return (
    <div className="toasts" role="status" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} className={t.bad ? "toast bad" : "toast"}>{t.message}</div>
      ))}
    </div>
  );
}

/** Runs a write once (guards double taps), reports the result and refreshes the screen. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const run = async <T,>(fn: () => Promise<T>, done?: string): Promise<T | undefined> => {
    if (busy) return;
    setBusy(true);
    try {
      const result = await fn();
      if (done) toast(done);
      await refresh();
      return result ?? (true as T);
    } catch (e) {
      toast((e as Error).message, true);
    } finally {
      setBusy(false);
    }
  };
  return { busy, run };
}

export function State({ error, loading }: { error?: Error; loading?: boolean }) {
  if (error) return <div className="empty bad">{error.message}</div>;
  if (loading) return <div className="empty">Loading…</div>;
  return null;
}

export const Badge = ({ value }: { value: string }) => <span className={`badge ${value}`}>{label(value)}</span>;
export const Tag = ({ children }: { children: ReactNode }) => <span className="tag">{children}</span>;

export function Stat({ title, value, sub, tone }: { title: string; value: ReactNode; sub?: ReactNode; tone?: "bad" | "good" }) {
  return (
    <div className="stat">
      <span>{title}</span>
      <strong className={tone}>{value}</strong>
      {sub && <small>{sub}</small>}
    </div>
  );
}

export type Column<T> = { head: string; cell: (row: T) => ReactNode; num?: boolean };

/** Table on wide screens; labelled cards on phones (see .table CSS). */
export function Table<T>({ rows, columns, href, empty = "Nothing here yet." }: { rows?: T[]; columns: Column<T>[]; href?: (row: T) => string; empty?: ReactNode }) {
  const router = useRouter();
  if (!rows) return <State loading />;
  if (!rows.length) return <div className="empty">{empty}</div>;
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>{columns.map((c) => <th key={c.head} className={c.num ? "num" : undefined}>{c.head}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr
              key={(r as any).id ?? i}
              className={href ? "link" : undefined}
              tabIndex={href ? 0 : undefined}
              onClick={href ? () => router.push(href(r)) : undefined}
              onKeyDown={href ? (e) => e.key === "Enter" && router.push(href(r)) : undefined}
            >
              {columns.map((c) => <td key={c.head} data-label={c.head} className={c.num ? "num" : undefined}>{c.cell(r)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Server-paginated, searchable list. */
export function List<T>({ path, columns, href, search, empty }: { path: string; columns: Column<T>[]; href?: (row: T) => string; search?: string; empty?: ReactNode }) {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const sep = path.includes("?") ? "&" : "?";
  const { data, error } = useApi<Page<T>>(`${path}${sep}page=${page}&q=${encodeURIComponent(q)}`, { keepPreviousData: true });
  return (
    <>
      {search && <input className="search" type="search" placeholder={search} aria-label={search} value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />}
      {error ? <State error={error} /> : <Table rows={data?.data} columns={columns} href={href} empty={q ? "No matches. Try a shorter search." : empty} />}
      {data && data.last_page > 1 && (
        <div className="pager">
          <button disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
          <span className="muted">Page {data.current_page} of {data.last_page}</span>
          <button disabled={page >= data.last_page} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      )}
    </>
  );
}

export type Field = {
  name: string; label: string; type?: "text" | "number" | "email" | "password" | "date" | "textarea" | "select" | "checkbox";
  options?: [string | number, string][]; required?: boolean; hint?: string; wide?: boolean;
};

export function Input({ field, value, onChange }: { field: Field; value: any; onChange: (v: any) => void }) {
  const { type = "text", name, required } = field;
  const common = { id: name, name, required };
  return (
    <label className={`field ${field.wide || type === "textarea" ? "wide" : ""} ${type === "checkbox" ? "check" : ""}`}>
      <span>{field.label}{required && " *"}</span>
      {type === "select" ? (
        <select {...common} value={value ?? ""} onChange={(e) => onChange(e.target.value)}>
          <option value="">Choose…</option>
          {field.options?.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      ) : type === "textarea" ? (
        <textarea {...common} rows={3} value={value ?? ""} onChange={(e) => onChange(e.target.value)} />
      ) : type === "checkbox" ? (
        <input {...common} type="checkbox" checked={!!value} onChange={(e) => onChange(e.target.checked)} />
      ) : (
        <input {...common} type={type} step={type === "number" ? "any" : undefined} inputMode={type === "number" ? "decimal" : undefined}
          value={value ?? ""} onChange={(e) => onChange(e.target.value)} />
      )}
      {field.hint && <small className="muted">{field.hint}</small>}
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
export function Form({ fields, initial = {}, submit, onSubmit, children }: {
  fields: Field[]; initial?: Record<string, any>; submit: string;
  onSubmit: (values: Record<string, any>) => Promise<unknown>; children?: ReactNode;
}) {
  const [values, setValues] = useState<Record<string, any>>(initial);
  const { busy, run } = useAction();
  const send = (e: FormEvent) => {
    e.preventDefault();
    void run(() => onSubmit(clean(values, fields)), "Saved");
  };
  return (
    <form className="form" onSubmit={send}>
      {fields.map((f) => <Input key={f.name} field={f} value={values[f.name]} onChange={(v) => setValues((s) => ({ ...s, [f.name]: v }))} />)}
      {children}
      <div className="wide"><button className="primary" disabled={busy}>{busy ? "Saving…" : submit}</button></div>
    </form>
  );
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  return (
    <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <header><h2>{title}</h2><button onClick={onClose} aria-label="Close">✕</button></header>
        {children}
      </div>
    </div>
  );
}

/** List plus add/edit dialog for simple records. */
export function Crud({ title, note, path, fields, columns, addLabel, search, initial = {}, filter }: {
  title: string; note?: string; path: string; fields: Field[]; columns: Column<any>[]; addLabel: string; search?: string;
  initial?: Record<string, any>; filter?: string;
}) {
  const [editing, setEditing] = useState<Record<string, any> | null>(null);
  const url = filter ? `${path}?${filter}` : path;
  const { data, error } = useApi<any>(search ? null : url);
  const all: Column<any>[] = [...columns, { head: "Actions", cell: (r) => <button onClick={(e) => { e.stopPropagation(); setEditing(r); }}>Edit</button> }];
  return (
    <>
      <PageHead title={title} note={note}><button className="primary" onClick={() => setEditing(initial)}>{addLabel}</button></PageHead>
      {search ? <List path={url} columns={all} search={search} /> : error ? <State error={error} /> : <Table rows={data?.data ?? data} columns={all} />}
      {editing && (
        <Modal title={editing.id ? `Edit ${editing.name ?? editing.title ?? ""}` : addLabel} onClose={() => setEditing(null)}>
          <Form fields={fields} initial={editing} submit="Save"
            onSubmit={async (v) => { await api(editing.id ? `${path}/${editing.id}` : path, editing.id ? "PUT" : "POST", { ...initial, ...v }); setEditing(null); }} />
        </Modal>
      )}
    </>
  );
}

export function Tabs({ tabs, current }: { tabs: [string, string][]; current: string }) {
  return (
    <nav className="tabs">
      {tabs.map(([href, text]) => <Link key={href} href={href} className={href === current ? "on" : undefined}>{text}</Link>)}
    </nav>
  );
}

/** Stock against reorder level, drawn like the fill of a shelf bin. */
export function BinGauge({ onHand, level }: { onHand: number; level: number }) {
  if (!level) return null;
  const pct = Math.max(0, Math.min(100, (onHand / (level * 3)) * 100));
  return <span className={`gauge ${onHand <= level ? "low" : ""}`} title={`Reorder at ${level}`}><i style={{ width: `${pct}%` }} /></span>;
}

export const Money = ({ v }: { v: unknown }) => <span className="mono">{money(v)}</span>;
