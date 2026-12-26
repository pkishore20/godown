"use client";
import { useParams } from "next/navigation";
import DocView from "@/features/documents/components/DocView";

export default function DocScreen() {
    return <DocView id={useParams<{ id: string }>().id} />;
}
