import type { PartyType } from "@/shared/types";

/** How each side is named and where it lives. The API calls vendors "supplier". */
export const PARTY: Record<PartyType, { one: string; many: string; base: string; module: "sales" | "purchases" }> = {
    customer: { one: "Customer", many: "Customers", base: "/directory/customers", module: "sales" },
    supplier: { one: "Vendor", many: "Vendors", base: "/directory/vendors", module: "purchases" },
};
