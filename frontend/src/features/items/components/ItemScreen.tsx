"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import ItemProfile from "@/features/items/components/ItemProfile";
import { useItem } from "@/features/items/hooks/useItems";
import { PageHead } from "@/shared/components/PageHead";
import { State } from "@/shared/components/State";
import { Tag } from "@/shared/components/Tag";
import { useSession } from "@/shared/hooks/useSession";

export default function ItemScreen() {
    const { id } = useParams<{ id: string }>();
    const { can } = useSession();
    const { data: i, error } = useItem(id);
    if (!i) return <State error={error} loading />;
    return (
        <>
            <PageHead
                title={i.name}
                note={
                    <>
                        <Tag>{i.sku}</Tag> {i.category} {i.hsn && `· HSN ${i.hsn}`} · GST {i.tax_rate}%
                    </>
                }
            >
                {can("items.edit") && (
                    <Link className="button" href={`/items/${id}/edit`}>
                        Edit item
                    </Link>
                )}
                <Link className="button" href={`/items/labels?item=${id}`}>
                    Print labels
                </Link>
            </PageHead>
            <ItemProfile i={i} />
        </>
    );
}
