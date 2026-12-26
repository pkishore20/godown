"use client";
import { notFound, useParams } from "next/navigation";
import DocList from "@/components/trade/DocList";
import { DOCS, type DocType } from "@/lib/docs";

export default function Page() {
  const type = useParams<{ type: string }>().type as DocType;
  if (!DOCS[type]) notFound();
  return <DocList key={type} type={type} />;
}
