"use client";
import { useParams } from "next/navigation";
import DocView from "@/components/trade/DocView";

export default function Page() {
  return <DocView id={useParams<{ id: string }>().id} />;
}
