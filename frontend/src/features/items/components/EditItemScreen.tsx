"use client";
import { useParams } from "next/navigation";
import ItemForm from "@/features/items/components/ItemForm";
import { useItem } from "@/features/items/hooks/useItems";
import { PageHead } from "@/shared/components/PageHead";
import { State } from "@/shared/components/State";

export default function EditItemScreen() {
    const { data, error } = useItem(useParams<{ id: string }>().id, { revalidateOnFocus: false });
    if (!data) return <State error={error} loading />;
    return (
        <>
            <PageHead title={`Edit ${data.name}`} />
            <ItemForm item={data} />
        </>
    );
}
