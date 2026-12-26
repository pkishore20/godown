"use client";
import { useActionCentre } from "@/features/dashboard/hooks/useDashboard";
import Approvals from "@/features/documents/components/Approvals";
import { State } from "@/shared/components/State";

export default function ApprovalsScreen() {
    const { data, error } = useActionCentre();
    return (
        <>
            <h1>Approvals</h1>
            {!data ? <State error={error} loading /> : <Approvals rows={data.approvals} />}
        </>
    );
}
