"use client";
import { notFound, useParams } from "next/navigation";
import { Suspense } from "react";
import DocEditor from "@/features/documents/components/DocEditor";
import { DOCS } from "@/shared/constants/documents";
import type { DocType } from "@/shared/types";

export default function NewDocScreen() {
    const type = useParams<{ type: string }>().type as DocType;
    if (!DOCS[type]) notFound();
    return (
        <Suspense>
            <DocEditor key={type} type={type} />
        </Suspense>
    );
}
