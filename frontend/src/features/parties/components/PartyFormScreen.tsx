"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { usePriceLists } from "@/features/items/hooks/useItems";
import { PARTIES } from "@/features/parties/api";
import { PARTY } from "@/features/parties/constants";
import { useParty } from "@/features/parties/hooks/useParties";
import type { PartyDetail } from "@/features/parties/types";
import { Input, type Field } from "@/shared/components/Form";
import { PageHead } from "@/shared/components/PageHead";
import { State } from "@/shared/components/State";
import { STATES } from "@/shared/constants/states";
import { useAction } from "@/shared/hooks/useAction";
import { api } from "@/shared/lib/api";
import { ifscProblem, lookupIfsc } from "@/shared/lib/ifsc";

const NUMBERS = ["payment_terms_days", "credit_limit", "opening_balance"];
const SHIPPING = ["shipping_address", "shipping_city", "shipping_state_code", "shipping_pin_code"];

/** Add or edit a customer or vendor on its own page. */
export default function PartyFormScreen({ type, id }: { type: "customer" | "supplier"; id?: string }) {
    const { data: party, error } = useParty(id ?? null);
    if (id && !party) return <State error={error} loading />;
    // Mounted once the record is here, so the boxes start filled.
    return <PartyForm type={type} party={party} />;
}

function PartyForm({ type, party }: { type: "customer" | "supplier"; party?: PartyDetail }) {
    const meta = PARTY[type];
    const router = useRouter();
    const { data: lists } = usePriceLists(type === "customer");
    const { busy, run } = useAction();
    const [values, setValues] = useState<Record<string, any>>(() => party ?? { payment_terms_days: 0, credit_limit: 0, opening_balance: 0 });
    const [same, setSame] = useState(() => !SHIPPING.some((name) => (party as Record<string, any> | undefined)?.[name]));

    // The bank and branch follow the IFSC code as soon as it is complete.
    const [ifscNote, setIfscNote] = useState<string | null>(null);
    const ifsc: string = values.ifsc_code ?? "";
    // A wrong code is flagged once it is full length or the box is left, not while it is still being typed.
    const [ifscLeft, setIfscLeft] = useState(false);
    const ifscWrong = ifsc ? ifscProblem(ifsc) : null;
    const ifscError = ifscWrong && (ifscLeft || ifsc.length >= 11) ? ifscWrong : undefined;
    useEffect(() => {
        if (ifscProblem(ifsc)) {
            setIfscNote(null);
            return;
        }
        const stop = new AbortController();
        setIfscNote("Looking up the bank…");
        lookupIfsc(ifsc, stop.signal)
            .then((found) => {
                if (!found) return setIfscNote("No bank found for this IFSC code");
                setValues((v) => ({ ...v, bank_name: found.bank, bank_branch: found.branch }));
                setIfscNote(`${found.bank}, ${found.branch}`);
            })
            .catch((e) => e.name !== "AbortError" && setIfscNote("Could not look the bank up. Enter it by hand."));
        return () => stop.abort();
    }, [ifsc]);

    const contact: Field[] = [
        { name: "name", label: "Name", required: true },
        { name: "phone", label: "Mobile number" },
        { name: "email", label: "Email address", type: "email" },
        { name: "gstin", label: "GSTIN", hint: "15 characters" },
        { name: "pan_number", label: "PAN number", hint: "Like ABCDE1234F" },
    ];
    const bank: Field[] = [
        { name: "bank_name", label: "Bank name" },
        { name: "bank_branch", label: "Branch" },
        { name: "account_number", label: "Account number" },
        { name: "ifsc_code", label: "IFSC code", hint: ifscNote ?? "Like SBIN0001234", error: ifscError },
    ];
    const address = (prefix: "" | "shipping_"): Field[] => [
        { name: `${prefix}address`, label: "Address", type: "textarea" },
        { name: `${prefix}city`, label: "City" },
        { name: `${prefix}state_code`, label: "State", type: "select", options: STATES },
        { name: `${prefix}pin_code`, label: "PIN code" },
    ];
    const terms: Field[] = [
        { name: "payment_terms_days", label: "Credit days", type: "number" },
        { name: "credit_limit", label: "Credit limit (0 = none)", type: "number" },
        // Vendor dues are purchase money: a role that cannot see them must not overwrite them.
        ...(party && party.opening_balance === undefined ? [] : [{ name: "opening_balance", label: "Opening balance", type: "number" as const }]),
        ...(type === "customer"
            ? [{ name: "price_list_id", label: "Price list", type: "select" as const, options: (lists ?? []).map((l) => [l.id, l.name] as [number, string]) }]
            : []),
        ...(party ? [{ name: "is_active", label: "Active", type: "checkbox" as const }] : []),
    ];

    const save = async (e: FormEvent) => {
        e.preventDefault();
        if (ifscWrong) {
            setIfscLeft(true);
            document.getElementById("ifsc_code")?.focus();
            return;
        }
        // Send only what the form shows, not the dues and papers that came with the record.
        const sent = Object.fromEntries(
            [...contact, ...bank, ...address(""), ...address("shipping_"), ...terms].map(({ name }) => {
                if (same && SHIPPING.includes(name)) return [name, null];
                const value = values[name];
                return [name, value === "" ? (NUMBERS.includes(name) ? undefined : null) : value];
            }),
        );
        const saved = await run(() => api<{ id: number }>(party ? `${PARTIES}/${party.id}` : PARTIES, party ? "PUT" : "POST", { ...sent, type }), "Saved");
        if (saved) router.push(`${meta.base}/${saved.id}`);
    };

    const inputs = (fields: Field[]) => (
        <div className="form two" onBlur={(e) => e.target.id === "ifsc_code" && setIfscLeft(true)}>
            {fields.map((f) => (
                <Input
                    key={f.name}
                    field={f}
                    value={values[f.name]}
                    onChange={(v) => setValues((s) => ({ ...s, [f.name]: f.name === "ifsc_code" ? String(v).toUpperCase().replace(/[^A-Za-z0-9]/g, "").slice(0, 11) : v }))}
                />
            ))}
        </div>
    );

    return (
        <form onSubmit={save}>
            <PageHead
                title={party ? `Edit ${party.name}` : `Add ${meta.one.toLowerCase()}`}
                note={party ? `${meta.one} ID ${party.code}` : `${meta.one} ID is given automatically when you save`}
            />
            <div className="party-form">
                <section className="panel">
                    <h3>Contact details</h3>
                    {inputs(contact)}
                </section>
                <section className="panel">
                    <h3>Bank details</h3>
                    {inputs(bank)}
                </section>
                <section className="panel">
                    <h3>Billing address</h3>
                    {inputs(address(""))}
                </section>
                <section className="panel">
                    <h3>Shipping address</h3>
                    <label className="same">
                        <input type="checkbox" checked={same} onChange={(e) => setSame(e.target.checked)} />
                        Same as billing address
                    </label>
                    {!same && inputs(address("shipping_"))}
                </section>
                <section className="panel whole">
                    <h3>Terms</h3>
                    {inputs(terms)}
                </section>
            </div>
            <div className="save-bar">
                <Link className="button" href={party ? `${meta.base}/${party.id}` : meta.base}>
                    Cancel
                </Link>
                <button className="primary" disabled={busy}>
                    {busy ? "Saving…" : `Save ${meta.one.toLowerCase()}`}
                </button>
            </div>
        </form>
    );
}
