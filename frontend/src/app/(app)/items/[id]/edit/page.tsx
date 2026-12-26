"use client";
import { useParams } from "next/navigation";
import { useApi } from "@/lib/api";
import ItemForm from "@/components/ItemForm";
import { PageHead, State } from "@/components/ui";

export default function EditItem() {
  const { data, error } = useApi<any>(`items/${useParams<{ id: string }>().id}`, { revalidateOnFocus: false });
  if (!data) return <State error={error} loading />;
  return <><PageHead title={`Edit ${data.name}`} /><ItemForm item={data} /></>;
}
