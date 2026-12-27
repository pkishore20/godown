"use client";
import { useParties } from "@/features/parties/hooks/useParties";
import { createPayment } from "@/features/payments/api";
import { Form } from "@/shared/components/Form";
import { FormPage } from "@/shared/components/FormPage";
import { money, today } from "@/shared/lib/format";

export default function PaymentForm({
    direction,
    partyId,
    documentId,
    amount,
    onClose,
}: {
    direction: "in" | "out";
    partyId?: number;
    documentId?: number;
    amount?: number;
    onClose: () => void;
}) {
    const kind = direction === "in" ? "customer" : "supplier";
    const { data } = useParties(kind, !partyId && !documentId);
    return (
        <FormPage title={direction === "in" ? "Payment received" : "Payment made"} onClose={onClose}>
            {amount !== undefined && <p className="muted">{money(amount)} is due.</p>}
            <Form
                fields={[
                    ...(partyId || documentId
                        ? []
                        : [
                              {
                                  name: "party_id",
                                  label: kind === "customer" ? "Customer" : "Supplier",
                                  type: "select" as const,
                                  required: true,
                                  options: (data?.data ?? []).map((p) => [p.id, `${p.name} (due ${money(p.due)})`] as [number, string]),
                              },
                          ]),
                    { name: "amount", label: "Amount", type: "number", required: true },
                    {
                        name: "method",
                        label: "Method",
                        type: "select",
                        required: true,
                        options: [
                            ["cash", "Cash"],
                            ["upi", "UPI"],
                            ["bank", "Bank transfer"],
                            ["card", "Card"],
                            ["cheque", "Cheque"],
                        ],
                    },
                    { name: "date", label: "Date", type: "date", required: true },
                    { name: "reference", label: "Reference / UTR" },
                ]}
                initial={{ amount, method: "cash", date: today() }}
                submit="Record payment"
                onSubmit={async (v) => {
                    await createPayment({
                        direction,
                        party_id: partyId || !documentId ? Number(partyId ?? v.party_id) : undefined,
                        amount: Number(v.amount),
                        method: v.method,
                        date: v.date,
                        reference: v.reference || undefined,
                        allocations: documentId
                            ? [{ document_id: documentId, amount: Math.min(Number(v.amount), amount ?? Number(v.amount)) }]
                            : undefined,
                    });
                    onClose();
                }}
            />
            <p className="muted">{documentId ? "Applied to this bill." : "Applied to the oldest unpaid bills first."}</p>
        </FormPage>
    );
}
