/** The warehouse of the user's own branch, else the first. */
export const homeWarehouse = (warehouses: any[], branchId: number | null): number =>
  (warehouses.find((w) => w.branch_id === branchId) ?? warehouses[0])?.id;
