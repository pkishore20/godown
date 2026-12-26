"use client";
import { notFound, useParams } from "next/navigation";
import DocList from "@/features/documents/components/DocList";
import { DOCS } from "@/shared/constants/documents";
import type { DocType } from "@/shared/types";

export default function DocListScreen() {
    const type = useParams<{ type: string }>().type as DocType;
    if (!DOCS[type]) notFound();
    return <DocList key={type} type={type} />;
}
