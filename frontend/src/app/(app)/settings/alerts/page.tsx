"use client";
import { api } from "@/lib/api";
import { useSession } from "@/components/session";
import { Form, PageHead } from "@/components/ui";

export default function Alerts() {
  const { company } = useSession();
  return (
    <>
      <PageHead title="Alerts & rules" note="Alerts appear on Today and in the Action centre." />
      <div className="card">
        <Form initial={company.settings} submit="Save rules"
          fields={[
            { name: "expiry_alert_days", label: "Warn before expiry (days)", type: "number", required: true },
            { name: "po_approval_above", label: "Purchase orders above this need approval", type: "number", required: true },
            { name: "discount_approval_above", label: "Order discounts above % need approval", type: "number", required: true },
            { name: "allow_negative_stock", label: "Allow selling below zero stock", type: "checkbox" },
            { name: "round_totals", label: "Round bill totals to the rupee", type: "checkbox" },
          ]}
          onSubmit={(v) => api("settings/company", "PUT", { settings: {
            expiry_alert_days: Number(v.expiry_alert_days), po_approval_above: Number(v.po_approval_above), discount_approval_above: Number(v.discount_approval_above),
            allow_negative_stock: !!v.allow_negative_stock, round_totals: !!v.round_totals,
          } }).then(() => window.location.reload())} />
      </div>
    </>
  );
}
