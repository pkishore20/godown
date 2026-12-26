"use client";
import { useApi } from "@/lib/api";
import { PageHead, State } from "@/components/ui";
import Approvals from "@/components/Approvals";
import DecisionList from "@/components/DecisionList";

export default function ActionCentre() {
  const { data, error } = useApi<any>("action-centre");
  return (
    <>
      <PageHead title="Action centre" note="Approvals first, then what the books suggest." />
      {!data ? <State error={error} loading /> : (
        <div className="cols">
          <section><h2>Waiting for approval</h2><Approvals rows={data.approvals} /></section>
          <section className="card"><h2>Suggested actions</h2><DecisionList items={data.decisions} /></section>
        </div>
      )}
    </>
  );
}
