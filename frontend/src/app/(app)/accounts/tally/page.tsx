"use client";
import { usePeriod } from "@/components/Period";
import { PageHead } from "@/components/ui";

export default function Tally() {
  const { query, picker } = usePeriod();
  return (
    <>
      <PageHead title="Tally export" note="Sales, purchases, credit and debit notes as vouchers.">{picker}</PageHead>
      <div className="card">
        <p>Ledgers named Sales, Purchase, CGST, SGST, IGST, Round Off and your party names must exist in Tally before importing.</p>
        <a className="button primary" href={`/api/v1/accounts/tally?${query}`} download>Download XML</a>
      </div>
    </>
  );
}
