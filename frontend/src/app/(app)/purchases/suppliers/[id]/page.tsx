"use client";
import { useParams } from "next/navigation";
import { PartyPage } from "@/components/trade/Parties";
export default function Page() { return <PartyPage id={useParams<{ id: string }>().id} />; }
