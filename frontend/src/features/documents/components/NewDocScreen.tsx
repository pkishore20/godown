"use client";
import { notFound, useParams, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import BillStart from "@/features/documents/components/BillStart";
import DocEditor from "@/features/documents/components/DocEditor";
import { DOCS } from "@/shared/constants/documents";
import type { DocType } from "@/shared/types";

export default function NewDocScreen() {
    const type = useParams<{ type: string }>().type as DocType;
    if (!DOCS[type]) notFound();
    return (
        <Suspense>
            <Start type={type} />
        </Suspense>
    );
}

/** A bill not made from another document first asks how it will be entered. */
function Start({ type }: { type: DocType }) {
    const params = useSearchParams();
    const add = params.get("add");
    if (type === "bill" && !add && !params.get("source") && !params.get("items")) return <BillStart />;
    return <DocEditor key={`${type}-${add}`} type={type} />;
}
