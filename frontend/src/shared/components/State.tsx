/** What a panel shows when it has nothing to show in the period. The panel itself stays as it is. */
export function NoData() {
    return <div className="no-data">Data not found</div>;
}

export function State({ error, loading }: { error?: Error; loading?: boolean }) {
    if (error) return <div className="empty bad">{error.message}</div>;
    if (loading) return <div className="empty">Loading…</div>;
    return null;
}
