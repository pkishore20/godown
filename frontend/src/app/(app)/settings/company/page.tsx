"use client";
import { api } from "@/lib/api";
import { STATES } from "@/lib/format";
import { useSession } from "@/components/session";
import { Form, PageHead } from "@/components/ui";

export default function Company() {
  const { company } = useSession();
  return (
    <>
      <PageHead title="Company & GST" note="These details print on every paper." />
      <div className="card">
        <Form initial={{ ...company, invoice_terms: company.settings.invoice_terms }} submit="Save company"
          fields={[
            { name: "name", label: "Business name", required: true }, { name: "gstin", label: "GSTIN" },
            { name: "state_code", label: "State", type: "select", options: STATES, required: true },
            { name: "phone", label: "Phone" }, { name: "email", label: "Email", type: "email" },
            { name: "address", label: "Address", type: "textarea" }, { name: "invoice_terms", label: "Terms printed on invoices", type: "textarea" },
          ]}
          onSubmit={({ name, gstin, state_code, phone, email, address, invoice_terms }) =>
            api("settings/company", "PUT", { name, gstin, state_code, phone, email, address, settings: { invoice_terms: invoice_terms ?? "" } })} />
      </div>
    </>
  );
}
