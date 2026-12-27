"use client";
import Link from "next/link";
import { partyListPath } from "@/features/parties/api";
import { PARTY } from "@/features/parties/constants";
import { Icon } from "@/shared/components/Icon";
import { List } from "@/shared/components/List";
import { PageHead } from "@/shared/components/PageHead";
import { Tag } from "@/shared/components/Tag";
import { useSession } from "@/shared/hooks/useSession";
import type { Party } from "@/features/parties/types";

export default function PartyList({ type }: { type: "customer" | "supplier" }) {
    const meta = PARTY[type];
    const { can } = useSession();
    const canEdit = can(`${meta.module}.edit`);
    const canCreate = can(`${meta.module}.create`);
    return (
        <>
            <PageHead title={meta.many}>
                {canCreate && (
                    <Link className="button primary" href={`${meta.base}/new`}>
                        Add {meta.one.toLowerCase()}
                    </Link>
                )}
            </PageHead>
            <List<Party>
                href={(r) => `${meta.base}/${r.id}`}
                path={partyListPath(type)}
                empty={`No ${meta.many.toLowerCase()} yet.`}
                columns={[
                    { head: `${meta.one} ID`, sort: "code", cell: (r) => r.code },
                    { head: "Name", sort: "name", cell: (r) => r.name },
                    { head: "Mobile", sort: "phone", cell: (r) => r.phone || "-" },
                    { head: "GSTIN", sort: "gstin", cell: (r) => (r.gstin ? <Tag>{r.gstin}</Tag> : "-") },
                    {
                        head: "Actions",
                        cell: (r) => (
                            <span className="icons">
                                <Link className="button" href={`${meta.base}/${r.id}`} aria-label={`View ${r.name}`} title="View">
                                    <Icon d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" />
                                </Link>
                                {canEdit && (
                                    <Link className="button" href={`${meta.base}/${r.id}/edit`} aria-label={`Edit ${r.name}`} title="Edit">
                                        <Icon d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4" />
                                    </Link>
                                )}
                            </span>
                        ),
                    },
                ]}
            />
        </>
    );
}
