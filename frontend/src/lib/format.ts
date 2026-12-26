const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2 });
const num = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 3 });

export const money = (v: unknown) => inr.format(Number(v ?? 0));
export const qty = (v: unknown) => num.format(Number(v ?? 0));
export const day = (v?: string | null) =>
  v ? new Date(v).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "-";
export const today = () => new Date().toLocaleDateString("en-CA");
export const monthStart = () => today().slice(0, 8) + "01";
export const label = (v: string) => (v.charAt(0).toUpperCase() + v.slice(1)).replace(/_/g, " ");

export const STATES: [string, string][] = [
  ["01", "Jammu & Kashmir"], ["02", "Himachal Pradesh"], ["03", "Punjab"], ["04", "Chandigarh"], ["05", "Uttarakhand"], ["06", "Haryana"],
  ["07", "Delhi"], ["08", "Rajasthan"], ["09", "Uttar Pradesh"], ["10", "Bihar"], ["11", "Sikkim"], ["12", "Arunachal Pradesh"], ["13", "Nagaland"],
  ["14", "Manipur"], ["15", "Mizoram"], ["16", "Tripura"], ["17", "Meghalaya"], ["18", "Assam"], ["19", "West Bengal"], ["20", "Jharkhand"],
  ["21", "Odisha"], ["22", "Chhattisgarh"], ["23", "Madhya Pradesh"], ["24", "Gujarat"], ["27", "Maharashtra"], ["29", "Karnataka"], ["30", "Goa"],
  ["32", "Kerala"], ["33", "Tamil Nadu"], ["34", "Puducherry"], ["36", "Telangana"], ["37", "Andhra Pradesh"],
];
