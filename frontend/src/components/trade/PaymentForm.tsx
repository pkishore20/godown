"use client";
import { api, useAll } from "@/lib/api";
import { money, today } from "@/lib/format";
import { Form, Modal } from "../ui";

export default function PaymentForm({ direction, partyId, documentId, amount, onClose }: {
  direction: "in" | "out"; partyId?: number; documentId?: number; amount?: number; onClose: () => void;
}) {
  const kind = direction === "in" ? "customer" : "supplier";
  const { data } = useAll(partyId || documentId ? null : `parties?type=${kind}`);
  return (
    <Modal title={direction === "in" ? "Payment received" : "Payment made"} onClose={onClose}>
      {amount !== undefined && <p className="muted">{money(amount)} is due.</p>}
      <Form
        fields={[
          ...(partyId || documentId ? [] : [{ name: "party_id", label: kind === "customer" ? "Customer" : "Supplier", type: "select" as const, required: true, options: (data?.data ?? []).map((p: any) => [p.id, `${p.name} (due ${money(p.due)})`] as [number, string]) }]),
          { name: "amount", label: "Amount", type: "number", required: true },
          { name: "method", label: "Method", type: "select", required: true, options: [["cash", "Cash"], ["upi", "UPI"], ["bank", "Bank transfer"], ["card", "Card"], ["cheque", "Cheque"]] },
          { name: "date", label: "Date", type: "date", required: true },
          { name: "reference", label: "Reference / UTR" },
        ]}
        initial={{ amount, method: "cash", date: today() }}
        submit="Record payment"
        onSubmit={async (v) => {
          await api("payments", "POST", {
            direction, party_id: partyId || !documentId ? Number(partyId ?? v.party_id) : undefined, amount: Number(v.amount), method: v.method, date: v.date, reference: v.reference || undefined,
            allocations: documentId ? [{ document_id: documentId, amount: Math.min(Number(v.amount), amount ?? Number(v.amount)) }] : undefined,
          });
          onClose();
        }}
      />
      <p className="muted">{documentId ? "Applied to this bill." : "Applied to the oldest unpaid bills first."}</p>
    </Modal>
  );
}
