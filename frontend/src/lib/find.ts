export const findByCode = (items: any[], code: string) => {
  const q = code.toLowerCase();
  const exact = items.find((i) => i.barcode === code || i.sku.toLowerCase() === q || i.name.toLowerCase() === q);
  if (exact) return exact;
  const partial = items.filter((i) => i.name.toLowerCase().includes(q));
  return partial.length === 1 ? partial[0] : undefined;
};
