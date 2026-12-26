"use client";
import { importFile } from "@/features/settings/api";
import { PageHead } from "@/shared/components/PageHead";
import { useAction } from "@/shared/hooks/useAction";
import { toast } from "@/shared/lib/toast";

const KINDS = [
    ["items", "Items", "sku,name,category,unit,hsn,tax_rate,sale_price,purchase_price,reorder_level,barcode"],
    ["customers", "Customers", "name,phone,email,gstin,address,opening_balance"],
    ["suppliers", "Suppliers", "name,phone,email,gstin,address,opening_balance"],
    ["opening_stock", "Opening stock", "sku,warehouse_code,qty,unit_cost,batch_no,expiry_date"],
    ["bank", "Bank statement", "date,reference,amount,narration"],
];

export default function ImportScreen() {
    const { busy, run } = useAction();
    const upload = async (kind: string, input: HTMLInputElement) => {
        const file = input.files?.[0];
        if (!file) return;
        await run(async () => {
            const r = await importFile(kind, file);
            toast(`${r.imported} rows imported`);
        });
        input.value = "";
    };
    return (
        <>
            <PageHead title="Import" note="CSV files. If any row is wrong, nothing is imported and you are told which row." />
            <div className="cols">
                {KINDS.map(([kind, title, columns]) => (
                    <section key={kind} className="card">
                        <h2>{title}</h2>
                        <p>
                            <a href={`data:text/csv;charset=utf-8,${encodeURIComponent(columns + "\n")}`} download={`${kind}.csv`}>
                                Download template
                            </a>
                        </p>
                        <input
                            type="file"
                            accept=".csv,text/csv"
                            aria-label={`Upload ${title}`}
                            disabled={busy}
                            onChange={(e) => upload(kind, e.target)}
                        />
                    </section>
                ))}
            </div>
        </>
    );
}
