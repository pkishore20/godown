"use client";
import { useParams } from "next/navigation";
import PartyPage from "@/features/parties/components/PartyPage";

export default function PartyScreen() {
    return <PartyPage id={useParams<{ id: string }>().id} />;
}
