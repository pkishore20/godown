"use client";
import { notFound, useParams } from "next/navigation";
import { Suspense } from "react";
import DocEditor from "@/components/trade/DocEditor";
import { DOCS, type DocType } from "@/lib/docs";

export default function Page() {
  const type = useParams<{ type: string }>().type as DocType;
  if (!DOCS[type]) notFound();
  return <Suspense><DocEditor key={type} type={type} /></Suspense>;
}
