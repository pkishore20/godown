/** The warehouse of the user's own branch, else the first. */
export const homeWarehouse = (warehouses: { id: number; branch_id: number }[], branchId: number | null) =>
    (warehouses.find((w) => w.branch_id === branchId) ?? warehouses[0])?.id;
