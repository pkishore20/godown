"use client";
import { useApi } from "@/lib/api";
import DecisionList from "@/components/DecisionList";
import { PageHead, State } from "@/components/ui";

export default function Decisions() {
  const { data, error } = useApi<any[]>("decisions");
  return (
    <>
      <PageHead title="Decisions" note="Worked out from your own stock and bills: what to buy, collect, reprice or clear." />
      <div className="card">{!data ? <State error={error} loading /> : <DecisionList items={data} />}</div>
    </>
  );
}
