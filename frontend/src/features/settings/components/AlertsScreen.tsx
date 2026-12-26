"use client";
import { updateCompany } from "@/features/settings/api";
import { Form } from "@/shared/components/Form";
import { PageHead } from "@/shared/components/PageHead";
import { useSession } from "@/shared/hooks/useSession";

export default function AlertsScreen() {
    const { company } = useSession();
    return (
        <>
            <PageHead title="Alerts & rules" note="Alerts appear on Today and in the Action centre." />
            <div className="card">
                <Form
                    initial={company.settings}
                    submit="Save rules"
                    fields={[
                        { name: "expiry_alert_days", label: "Warn before expiry (days)", type: "number", required: true },
                        { name: "po_approval_above", label: "Purchase orders above this need approval", type: "number", required: true },
                        { name: "discount_approval_above", label: "Order discounts above % need approval", type: "number", required: true },
                        { name: "low_stock_alerts", label: "Tell me when an item needs reordering", type: "checkbox" },
                        { name: "overdue_alerts", label: "Tell me when a customer payment is overdue", type: "checkbox" },
                        { name: "allow_negative_stock", label: "Allow selling below zero stock", type: "checkbox" },
                        { name: "round_totals", label: "Round bill totals to the rupee", type: "checkbox" },
                    ]}
                    onSubmit={(v) =>
                        updateCompany({
                            settings: {
                                expiry_alert_days: Number(v.expiry_alert_days),
                                po_approval_above: Number(v.po_approval_above),
                                discount_approval_above: Number(v.discount_approval_above),
                                low_stock_alerts: !!v.low_stock_alerts,
                                overdue_alerts: !!v.overdue_alerts,
                                allow_negative_stock: !!v.allow_negative_stock,
                                round_totals: !!v.round_totals,
                            },
                        }).then(() => window.location.reload())
                    }
                />
            </div>
        </>
    );
}
