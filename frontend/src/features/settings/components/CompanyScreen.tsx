"use client";
import { updateCompany } from "@/features/settings/api";
import { Form } from "@/shared/components/Form";
import { PageHead } from "@/shared/components/PageHead";
import { STATES } from "@/shared/constants/states";
import { useSession } from "@/shared/hooks/useSession";

export default function CompanyScreen() {
    const { company } = useSession();
    return (
        <>
            <PageHead title="Company & GST" note="These details print on every paper." />
            <div className="card">
                <Form
                    initial={{ ...company, invoice_terms: company.settings.invoice_terms }}
                    submit="Save company"
                    fields={[
                        { name: "name", label: "Business name", required: true },
                        { name: "gstin", label: "GSTIN" },
                        { name: "state_code", label: "State", type: "select", options: STATES, required: true },
                        { name: "phone", label: "Phone" },
                        { name: "email", label: "Email", type: "email" },
                        { name: "address", label: "Address", type: "textarea" },
                        { name: "invoice_terms", label: "Terms printed on invoices", type: "textarea" },
                    ]}
                    onSubmit={({ name, gstin, state_code, phone, email, address, invoice_terms }) =>
                        updateCompany({ name, gstin, state_code, phone, email, address, settings: { invoice_terms: invoice_terms ?? "" } })
                    }
                />
            </div>
        </>
    );
}
