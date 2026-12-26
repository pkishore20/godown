"use client";
import { postCount } from "@/features/stock/api";
import { useStockOrder } from "@/features/stock/hooks/useStock";
import { Modal } from "@/shared/components/Modal";
import { useAction } from "@/shared/hooks/useAction";
import { useSession } from "@/shared/hooks/useSession";
import { label } from "@/shared/lib/format";

export default function StockOrderDetail({ id, onClose }: { id: number; onClose: () => void }) {
    const { data: o } = useStockOrder(id);
    const { can } = useSession();
    const { busy, run } = useAction();
    if (!o) return null;
    return (
        <Modal title={`${o.number} · ${label(o.type)}`} onClose={onClose}>
            <p className="muted">
                {o.warehouse.name}
                {o.to_warehouse && ` → ${o.to_warehouse.name}`} {o.reason && `· ${o.reason}`}
            </p>
            <ul className="plain">
                {o.lines.map((l) => (
                    <li key={l.id}>
                        {l.item.name}: <strong>{l.qty}</strong> {l.item.unit}
                        {l.expected_qty !== null && (
                            <span className={l.qty === l.expected_qty ? "muted" : "bad"}> (system had {l.expected_qty})</span>
                        )}
                    </li>
                ))}
            </ul>
            {o.status === "open" && can("stock.edit") && (
                <button
                    className="primary"
                    disabled={busy}
                    onClick={async () => (await run(() => postCount(id), "Stock corrected")) && onClose()}
                >
                    Post count and correct stock
                </button>
            )}
        </Modal>
    );
}
