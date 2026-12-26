"use client";
import { useParams } from "next/navigation";
import { useApi } from "@/lib/api";
import { money } from "@/lib/format";
import QrImage from "@/components/QrImage";

export default function Pay() {
  const { data, error } = useApi<any>(`public/pay/${useParams<{ token: string }>().token}`);
  return (
    <main className="auth">
      <div className="card" style={{ textAlign: "center" }}>
        {error ? <p>This payment link has expired or does not exist. Ask the seller for a new one.</p> : !data ? <p>Loading…</p> : (
          <>
            <h2>{data.company}</h2>
            <p>Invoice {data.number}</p>
            {data.paid ? <h1 className="good">Paid. Thank you.</h1> : (
              <>
                <h1>{money(data.amount)}</h1>
                {data.upi ? (
                  <><QrImage text={data.upi} /><p><a className="button primary" href={data.upi}>Pay with a UPI app</a></p></>
                ) : <p>Please pay the seller directly and quote the invoice number.</p>}
              </>
            )}
          </>
        )}
      </div>
    </main>
  );
}
