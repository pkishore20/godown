const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2 });
const num = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 3 });

export const money = (v: unknown) => inr.format(Number(v ?? 0));
export const qty = (v: unknown) => num.format(Number(v ?? 0));
export const day = (v?: string | null) =>
    v ? new Date(v).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "-";
export const today = () => new Date().toLocaleDateString("en-CA");
export const monthStart = () => today().slice(0, 8) + "01";
export const label = (v: string) => (v.charAt(0).toUpperCase() + v.slice(1)).replace(/_/g, " ");
