"use client";
import Link from "next/link";
import PartyProfile from "@/features/parties/components/PartyProfile";
import { PARTIES } from "@/features/parties/api";
import { PARTY } from "@/features/parties/constants";
import { useParty } from "@/features/parties/hooks/useParties";
import { useFormPage } from "@/shared/components/FormPage";
import PaymentForm from "@/features/payments/components/PaymentForm";
import { ExportMenu } from "@/shared/components/ExportMenu";
import { PageHead } from "@/shared/components/PageHead";
import { State } from "@/shared/components/State";
import { useSession } from "@/shared/hooks/useSession";
import { DOCS, docPath } from "@/shared/constants/documents";
import type { DocType } from "@/shared/types";

export default function PartyPage({ id }: { id: string }) {
    const { data: p, error } = useParty(id);
    const { can } = useSession();
    const [pay, openPay, closePay] = useFormPage<true>();
    if (!p) return <State error={error} loading />;
    const sales = p.type === "customer";
    const meta = PARTY[p.type];
    const canEdit = can(`${meta.module}.edit`);
    const canCreate = can(`${meta.module}.create`);
    if (pay) return <PaymentForm direction={sales ? "in" : "out"} partyId={p.id} onClose={closePay} />;
    return (
        <>
            <PageHead title={p.name} note={`${meta.one} details`}>
                {canEdit && (
                    <Link className="button" href={`${meta.base}/${p.id}/edit`}>
                        Edit
                    </Link>
                )}
                <ExportMenu href={(format) => `/api/v1/${PARTIES}?type=${p.type}&q=${encodeURIComponent(p.code)}&format=${format}`} />
                {canCreate &&
                    ((sales ? ["invoice", "sales_order"] : ["bill", "purchase_order"]) as DocType[]).map((type) => (
                        <Link key={type} className="button" href={`${docPath(type, "new")}?party=${p.id}`}>
                            New {DOCS[type].one.toLowerCase()}
                        </Link>
                    ))}
                {canCreate && (
                    <button className="primary" onClick={() => openPay(true)}>
                        {sales ? "Receive payment" : "Make payment"}
                    </button>
                )}
            </PageHead>
            <PartyProfile p={p} editable={canEdit} />
        </>
    );
}
