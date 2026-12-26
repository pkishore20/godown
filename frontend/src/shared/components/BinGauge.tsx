/** Stock against reorder level, drawn like the fill of a shelf bin. */
export function BinGauge({ onHand, level }: { onHand: number; level: number }) {
    if (!level) return null;
    const pct = Math.max(0, Math.min(100, (onHand / (level * 3)) * 100));
    return (
        <span className={`gauge ${onHand <= level ? "low" : ""}`} title={`Reorder at ${level}`}>
            <i style={{ width: `${pct}%` }} />
        </span>
    );
}
