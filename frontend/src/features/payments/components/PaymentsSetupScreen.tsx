"use client";
import { useGatewaySetup } from "@/features/payments/hooks/usePayments";
import { updateCompany } from "@/features/settings/api";
import { Form } from "@/shared/components/Form";
import { PageHead } from "@/shared/components/PageHead";
import { useSession } from "@/shared/hooks/useSession";

export default function PaymentsSetupScreen() {
    const { company } = useSession();
    const { data } = useGatewaySetup();
    return (
        <>
            <PageHead title="Payments setup" />
            <div className="card">
                <h2>UPI</h2>
                <Form
                    initial={{ upi_id: company.settings.upi_id }}
                    fields={[{ name: "upi_id", label: "Your UPI ID", hint: "For example shopname@okbank" }]}
                    submit="Save UPI ID"
                    onSubmit={(v) => updateCompany({ settings: { upi_id: v.upi_id ?? "" } }).then(() => window.location.reload())}
                />
            </div>
            {data && (
                <div className="card">
                    <h2>Automatic matching from your gateway</h2>
                    <p>
                        POST JSON <code>{"{reference, amount, date, narration}"}</code> to this address, with header{" "}
                        <code>X-Signature</code> = HMAC-SHA256 of the body using your secret.
                    </p>
                    <p className="mono">
                        {window.location.origin}
                        {data.webhook_path}
                    </p>
                    <details>
                        <summary>Show signing secret</summary>
                        <p className="mono" style={{ wordBreak: "break-all" }}>
                            {data.secret}
                        </p>
                    </details>
                </div>
            )}
        </>
    );
}
