"use client";
import DecisionList from "@/features/advisor/components/DecisionList";
import { useDecisions } from "@/features/advisor/hooks/useAdvisor";
import { PageHead } from "@/shared/components/PageHead";
import { State } from "@/shared/components/State";

export default function DecisionsScreen() {
    const { data, error } = useDecisions();
    return (
        <>
            <PageHead title="Decisions" note="Worked out from your own stock and bills: what to buy, collect, reprice or clear." />
            <div className="card">{!data ? <State error={error} loading /> : <DecisionList items={data} />}</div>
        </>
    );
}
