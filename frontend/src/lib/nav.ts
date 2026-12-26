import { docPath } from "./docs";

export type Link = { href: string; text: string; perm?: string };
export type Module = { href: string; text: string; icon: string; key: string; perm?: string; links: Link[] };

export const MODULES: Module[] = [
  { href: "/home", text: "Home", icon: "M3 11 12 4l9 7M5 10v10h14V10", key: "h", links: [
    { href: "/home", text: "Today" }, { href: "/home/branches", text: "All branches", perm: "reports.view" },
    { href: "/home/setup", text: "Help & setup" }, { href: "/actions", text: "Action centre" }, { href: "/home/map", text: "Module map" },
  ] },
  { href: "/items", text: "Items", icon: "M4 7l8-4 8 4v10l-8 4-8-4zM4 7l8 4 8-4M12 11v10", key: "i", perm: "items.view", links: [
    { href: "/items", text: "All items" }, { href: "/items/new", text: "New item", perm: "items.edit" }, { href: "/items/batches", text: "Batches & expiry" },
    { href: "/items/price-lists", text: "Price lists" }, { href: "/items/units-kits", text: "Units & kits" }, { href: "/items/labels", text: "Labels" },
  ] },
  { href: "/stock", text: "Stock", icon: "M3 21V9l9-5 9 5v12M7 21v-7h10v7M7 17h10", key: "k", perm: "stock.view", links: [
    { href: "/stock", text: "Warehouses" }, { href: "/stock/transfers", text: "Transfers & adjustments" }, { href: "/stock/counts", text: "Counts" }, { href: "/stock/opening", text: "Opening stock", perm: "stock.edit" },
  ] },
  { href: "/sales/invoice", text: "Sales", icon: "M4 19V5m0 14h16M8 15l4-5 3 3 5-7", key: "s", perm: "sales.view", links: [
    { href: docPath("quotation"), text: "Quotations" }, { href: docPath("sales_order"), text: "Orders" }, { href: "/sales/pick-pack", text: "Pick & pack" },
    { href: docPath("delivery_challan"), text: "Challans" }, { href: docPath("invoice"), text: "Invoices" }, { href: "/sales/payments", text: "Payments received" },
    { href: docPath("credit_note"), text: "Returns" }, { href: "/sales/customers", text: "Customers" },
  ] },
  { href: "/purchases/purchase_order", text: "Purchases", icon: "M3 4h2l2.5 11h10L20 7H6M9 20h.01M17 20h.01", key: "p", perm: "purchases.view", links: [
    { href: "/purchases/reorder", text: "Reorder list" }, { href: docPath("purchase_order"), text: "Orders" }, { href: docPath("goods_receipt"), text: "Goods receipts" },
    { href: docPath("bill"), text: "Bills" }, { href: "/purchases/matching", text: "Bill matching", perm: "costs.view" }, { href: "/purchases/payments", text: "Payments made", perm: "costs.view" },
    { href: docPath("debit_note"), text: "Debit notes" }, { href: "/purchases/suppliers", text: "Suppliers" },
  ] },
  { href: "/accounts", text: "Accounts", icon: "M5 3h14v18H5zM8 7h8M8 11h2m4 0h2M8 15h2m4 0h2", key: "a", perm: "accounts.view", links: [
    { href: "/accounts", text: "Overview" }, { href: "/accounts/expenses", text: "Expenses" }, { href: "/accounts/gst", text: "GST returns" },
    { href: "/accounts/valuation", text: "Valuation" }, { href: "/accounts/collections", text: "Collections" }, { href: "/accounts/tally", text: "Tally export" },
  ] },
  { href: "/advisor", text: "Advisor", icon: "M12 3a6 6 0 0 0-3 11v3h6v-3a6 6 0 0 0-3-11zM9.5 21h5", key: "v", links: [
    { href: "/advisor", text: "Decisions", perm: "reports.view" }, { href: "/advisor/trust", text: "Trust score", perm: "reports.view" },
    { href: "/advisor/close-day", text: "Close day & leak watch", perm: "accounts.view" }, { href: "/advisor/missions", text: "Team missions" },
  ] },
  { href: "/reports", text: "Reports", icon: "M5 21V10m7 11V3m7 18v-7", key: "r", links: [{ href: "/reports", text: "All reports" }] },
  { href: "/settings", text: "Settings", icon: "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2", key: "g", links: [
    { href: "/settings", text: "General" }, { href: "/settings/company", text: "Company & GST", perm: "settings.manage" }, { href: "/settings/users", text: "Users & roles", perm: "users.manage" },
    { href: "/settings/branches", text: "Branches", perm: "settings.manage" }, { href: "/settings/alerts", text: "Alerts", perm: "settings.manage" }, { href: "/settings/import", text: "Import", perm: "settings.manage" },
    { href: "/settings/activity", text: "Activity log", perm: "settings.manage" }, { href: "/settings/payments", text: "Payments setup", perm: "settings.manage" },
    { href: "/settings/plan", text: "Plan & billing", perm: "settings.manage" }, { href: "/settings/shortcuts", text: "Shortcuts" }, { href: "/settings/workflow", text: "Workflow map" },
  ] },
];
