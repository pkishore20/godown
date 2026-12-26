"use client";
import { tallyFileUrl } from "@/features/accounts/api";
import { PageHead } from "@/shared/components/PageHead";
import { usePeriod } from "@/shared/hooks/usePeriod";

export default function TallyScreen() {
    const { query, picker } = usePeriod();
    return (
        <>
            <PageHead title="Tally export" note="Sales, purchases, credit and debit notes as vouchers.">
                {picker}
            </PageHead>
            <div className="card">
                <p>Ledgers named Sales, Purchase, CGST, SGST, IGST, Round Off and your party names must exist in Tally before importing.</p>
                <a className="button primary" href={tallyFileUrl(query)} download>
                    Download XML
                </a>
            </div>
        </>
    );
}
