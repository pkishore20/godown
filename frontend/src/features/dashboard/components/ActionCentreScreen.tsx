"use client";
import DecisionList from "@/features/advisor/components/DecisionList";
import { useActionCentre } from "@/features/dashboard/hooks/useDashboard";
import Approvals from "@/features/documents/components/Approvals";
import { PageHead } from "@/shared/components/PageHead";
import { State } from "@/shared/components/State";

export default function ActionCentreScreen() {
    const { data, error } = useActionCentre();
    return (
        <>
            <PageHead title="Action centre" note="Approvals first, then what the books suggest." />
            {!data ? (
                <State error={error} loading />
            ) : (
                <div className="cols">
                    <section>
                        <h2>Waiting for approval</h2>
                        <Approvals rows={data.approvals} />
                    </section>
                    <section className="card">
                        <h2>Suggested actions</h2>
                        <DecisionList items={data.decisions} />
                    </section>
                </div>
            )}
        </>
    );
}
