"use client";
import { useApi } from "@/lib/api";
import Approvals from "@/components/Approvals";
import { State } from "@/components/ui";

export default function PhoneApprovals() {
  const { data, error } = useApi<any>("action-centre");
  return <><h1>Approvals</h1>{!data ? <State error={error} loading /> : <Approvals rows={data.approvals} />}</>;
}
