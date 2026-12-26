"use client";
import { useState } from "react";
import { api, useApi } from "@/lib/api";
import { day, money, qty, today } from "@/lib/format";
import { useSession } from "@/components/session";
import { Form, PageHead, State, Stat, Table } from "@/components/ui";

export default function CloseDay() {
  const { user, can } = useSession();
  const { data: branches } = useApi<any[]>("branches");
  const [branch, setBranch] = useState("");
  const [date, setDate] = useState(today());
  const id = branch || String(user.branch_id ?? branches?.[0]?.id ?? "");
  const { data: d, error } = useApi<any>(id && can("accounts.edit") ? `day-close?branch_id=${id}&date=${date}` : null);
  const { data: leaks } = useApi<any>("leaks");
  return (
    <>
      <PageHead title="Close day & leak watch">
        <select aria-label="Branch" value={id} onChange={(e) => setBranch(e.target.value)}>{branches?.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
        <input type="date" aria-label="Date" max={today()} value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
      </PageHead>
      {d ? (
        <>
          <div className="stats">
            <Stat title="Cash received" value={money(d.cash_in)} /><Stat title="Cash paid" value={money(d.cash_paid)} />
            <Stat title="Cash expenses" value={money(d.cash_expenses)} /><Stat title="Drawer should hold" value={money(d.expected_cash)} />
          </div>
          <div className="card">
            {d.closed ? <p>Closed. Counted {money(d.closed.counted_cash)}, difference <strong className={d.closed.variance < 0 ? "bad" : "good"}>{money(d.closed.variance)}</strong>.</p> : (
              <Form key={`${id}-${date}`} fields={[{ name: "counted_cash", label: "Cash counted in drawer", type: "number", required: true }, { name: "notes", label: "Notes" }]} submit="Close this day"
                onSubmit={(v) => api("day-close", "POST", { branch_id: Number(id), date, counted_cash: Number(v.counted_cash), notes: v.notes || undefined })} />
            )}
          </div>
        </>
      ) : can("accounts.edit") && <State error={error} loading />}
      {leaks && (
        <>
          <h2>Leak watch, last 30 days</h2>
          <h3>Sold below cost</h3>
          <Table rows={leaks.below_cost} href={(r: any) => `/sales/invoice/${r.id}`} empty="None." columns={[{ head: "Invoice", cell: (r: any) => r.number }, { head: "Item", cell: (r: any) => r.name }, { head: "Lost", num: true, cell: (r: any) => money(r.loss) }]} />
          <h3>Large discounts</h3>
          <Table rows={leaks.heavy_discounts} href={(r: any) => `/sales/invoice/${r.id}`} empty="None." columns={[{ head: "Invoice", cell: (r: any) => r.number }, { head: "Item", cell: (r: any) => r.description }, { head: "Discount %", num: true, cell: (r: any) => qty(r.discount_pct) }]} />
          <h3>Stock written off</h3>
          <Table rows={leaks.stock_written_off} empty="None." columns={[{ head: "Date", cell: (r: any) => day(r.created_at) }, { head: "Item", cell: (r: any) => r.item.name }, { head: "By", cell: (r: any) => r.user?.name }, { head: "Qty", num: true, cell: (r: any) => qty(r.qty) }]} />
          <h3>Cash short</h3>
          <Table rows={leaks.cash_short} empty="None." columns={[{ head: "Date", cell: (r: any) => day(r.date) }, { head: "Short by", num: true, cell: (r: any) => money(-r.variance) }, { head: "Note", cell: (r: any) => r.notes || "-" }]} />
          <h3>Cancelled invoices</h3>
          <Table rows={leaks.cancelled} href={(r: any) => `/sales/invoice/${r.id}`} empty="None." columns={[{ head: "Invoice", cell: (r: any) => r.number }, { head: "Reason", cell: (r: any) => r.meta?.cancel_reason }, { head: "Amount", num: true, cell: (r: any) => money(r.total) }]} />
        </>
      )}
    </>
  );
}
