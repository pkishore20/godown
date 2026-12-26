export function State({ error, loading }: { error?: Error; loading?: boolean }) {
    if (error) return <div className="empty bad">{error.message}</div>;
    if (loading) return <div className="empty">Loading…</div>;
    return null;
}
