"use client";
import { useState } from "react";
import { api, useAll } from "@/lib/api";
import { day, money } from "@/lib/format";
import { useSession } from "@/components/session";
import { Badge, List, Modal, PageHead, Tag, useAction } from "@/components/ui";
import Link from "next/link";

export default function Collections() {
  const { can } = useSession();
  const [matching, setMatching] = useState<any>(null);
  const [doc, setDoc] = useState("");
  const { data: unpaid } = useAll(matching ? "documents?type=invoice" : null);
  const { busy, run } = useAction();
  return (
    <>
      <PageHead title="Collections" note="Bank and gateway receipts, matched to invoices automatically when the invoice number is in the narration.">
        {can("settings.manage") && <Link className="button" href="/settings/import">Import bank file</Link>}
      </PageHead>
      <List<any> path="collections" empty="No receipts yet. Import a bank statement or connect your gateway." columns={[
        { head: "Reference", cell: (r) => <Tag>{r.reference}</Tag> }, { head: "Date", cell: (r) => day(r.date) }, { head: "Narration", cell: (r) => r.narration || "-" },
        { head: "Amount", num: true, cell: (r) => money(r.amount) }, { head: "Status", cell: (r) => <Badge value={r.status} /> },
        { head: "Actions", cell: (r) => r.status === "unmatched" && <button onClick={() => { setDoc(""); setMatching(r); }}>Match</button> },
      ]} />
      {matching && (
        <Modal title={`Match ${money(matching.amount)}`} onClose={() => setMatching(null)}>
          <label className="field"><span>Unpaid invoice</span>
            <select value={doc} onChange={(e) => setDoc(e.target.value)}>
              <option value="">Choose…</option>
              {unpaid?.data.filter((d: any) => d.balance > 0 && d.party).map((d: any) => <option key={d.id} value={d.id}>{d.number} · {d.party.name} · {money(d.balance)}</option>)}
            </select>
          </label>
          <p><button className="primary" disabled={!doc || busy} onClick={async () => (await run(() => api(`collections/${matching.id}/match`, "POST", { document_id: Number(doc) }), "Matched")) && setMatching(null)}>Match receipt</button></p>
        </Modal>
      )}
    </>
  );
}
