"use client";
import { savePriceList } from "@/features/items/api";
import { useItems, usePriceLists } from "@/features/items/hooks/useItems";
import { FormPage, useFormPage } from "@/shared/components/FormPage";
import { PageHead } from "@/shared/components/PageHead";
import { State } from "@/shared/components/State";
import { useAction } from "@/shared/hooks/useAction";
import { useSession } from "@/shared/hooks/useSession";
import { money } from "@/shared/lib/format";

export default function PriceListsScreen() {
    const { can } = useSession();
    const { data: lists } = usePriceLists();
    const { data: items } = useItems();
    const [edit, openForm, closeForm, setEdit] = useFormPage<{ id?: number; name: string; prices: Record<number, string> }>();
    const { busy, run } = useAction();
    const save = async () => {
        const prices = Object.entries(edit!.prices)
            .filter(([, v]) => v !== "")
            .map(([item_id, price]) => ({ item_id: Number(item_id), price: Number(price) }));
        if (await run(() => savePriceList({ name: edit!.name, prices }, edit!.id), "Saved")) closeForm();
    };
    if (edit)
        return (
            <FormPage title={edit.id ? "Edit price list" : "New price list"} onClose={closeForm}>
                    <label className="field">
                        <span>Name *</span>
                        <input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
                    </label>
                    <p className="muted">Leave a price empty to use the usual sale price.</p>
                    {items?.data.map((i) => (
                        <label key={i.id} className="actions" style={{ justifyContent: "space-between", marginBottom: 6 }}>
                            <span>
                                {i.name} <small>{money(i.sale_price)}</small>
                            </span>
                            <input
                                type="number"
                                step="any"
                                style={{ width: 120 }}
                                value={edit.prices[i.id] ?? ""}
                                onChange={(e) => setEdit({ ...edit, prices: { ...edit.prices, [i.id]: e.target.value } })}
                            />
                        </label>
                    ))}
                    <button className="primary" disabled={busy || !edit.name} onClick={save}>
                        Save list
                    </button>
            </FormPage>
        );
    return (
        <>
            <PageHead title="Price lists" note="Give a customer their own prices. Set the list on the customer.">
                {can("items.create") && (
                    <button className="primary" onClick={() => openForm({ name: "", prices: {} })}>
                        New price list
                    </button>
                )}
            </PageHead>
            {!lists ? (
                <State loading />
            ) : !lists.length ? (
                <div className="empty">No price lists yet.</div>
            ) : (
                <div className="cols">
                    {lists.map((l) => (
                        <section className="card" key={l.id}>
                            <h2>{l.name}</h2>
                            <ul className="plain">
                                {l.prices.map((p) => (
                                    <li key={p.id}>
                                        {p.item.name}: <span className="mono">{money(p.price)}</span>{" "}
                                        <small>(usual {money(p.item.sale_price)})</small>
                                    </li>
                                ))}
                            </ul>
                            {can("items.edit") && (
                                <button
                                    onClick={() =>
                                        openForm({
                                            id: l.id,
                                            name: l.name,
                                            prices: Object.fromEntries(l.prices.map((p) => [p.item_id, String(p.price)])),
                                        })
                                    }
                                >
                                    Edit
                                </button>
                            )}
                        </section>
                    ))}
                </div>
            )}
        </>
    );
}
