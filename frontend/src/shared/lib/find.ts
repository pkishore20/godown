type Coded = { barcode: string | null; sku: string; name: string };

/** Finds one item by barcode, code or name; a partial name counts only when it fits a single item. */
export const findByCode = <T extends Coded>(items: T[], code: string) => {
    const q = code.toLowerCase();
    const exact = items.find((i) => i.barcode === code || i.sku.toLowerCase() === q || i.name.toLowerCase() === q);
    if (exact) return exact;
    const partial = items.filter((i) => i.name.toLowerCase().includes(q));
    return partial.length === 1 ? partial[0] : undefined;
};
