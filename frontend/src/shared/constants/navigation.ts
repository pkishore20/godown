import { docPath } from "./documents";

export type Link = { href: string; text: string; perm?: string };
export type Module = { href: string; text: string; icon: string; key: string; perm?: string; links: Link[] };

export const MODULES: Module[] = [
    {
        href: "/home",
        text: "Home",
        icon: "M3 11 12 4l9 7M5 10v10h14V10",
        key: "h",
        links: [
            { href: "/home", text: "Dashboard" },
        ],
    },
    {
        href: "/items",
        text: "Items",
        icon: "M4 7l8-4 8 4v10l-8 4-8-4zM4 7l8 4 8-4M12 11v10",
        key: "i",
        perm: "items.view",
        links: [
            { href: "/items", text: "All items" },
            { href: "/items/batches", text: "Batches & expiry" },
            { href: "/items/units-kits", text: "Units & kits" },
            { href: "/items/labels", text: "Labels" },
        ],
    },
    {
        href: "/stock",
        text: "Stock",
        icon: "M3 21V9l9-5 9 5v12M7 21v-7h10v7M7 17h10",
        key: "k",
        perm: "stock.view",
        links: [
            { href: "/stock", text: "Warehouses" },
            { href: "/stock/transfers", text: "Transfers & adjustments" },
            { href: "/stock/counts", text: "Counts" },
            { href: "/stock/opening", text: "Opening stock", perm: "stock.create" },
        ],
    },
    {
        href: "/sales/invoice",
        text: "Sales",
        icon: "M4 19V5m0 14h16M8 15l4-5 3 3 5-7",
        key: "s",
        perm: "sales.view",
        links: [
            { href: docPath("quotation"), text: "Quotations" },
            { href: docPath("invoice"), text: "Invoices" },
            { href: "/sales/payments", text: "Payments received" },
        ],
    },
    {
        href: "/purchases/bill",
        text: "Purchases",
        icon: "M3 4h2l2.5 11h10L20 7H6M9 20h.01M17 20h.01",
        key: "p",
        perm: "purchases.view",
        links: [
            { href: "/purchases/reorder", text: "Reorder list" },
            { href: docPath("goods_receipt"), text: "Goods receipts" },
            { href: docPath("bill"), text: "Bills" },
            { href: "/purchases/payments", text: "Payments made", perm: "costs.view" },
            { href: docPath("debit_note"), text: "Debit notes" },
        ],
    },
    {
        href: "/directory/customers",
        text: "Contact details",
        icon: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 20c0-3.3 2.7-6 6-6s6 2.700 6 6M16 4.500a3.500 3.500 0 0 1 0 6.500M17 14c2.500.500 4 2.800 4 6",
        key: "d",
        links: [
            { href: "/directory/customers", text: "Customers", perm: "sales.view" },
            { href: "/directory/vendors", text: "Vendors", perm: "purchases.view" },
        ],
    },
    {
        href: "/accounts",
        text: "Accounts",
        icon: "M5 3h14v18H5zM8 7h8M8 11h2m4 0h2M8 15h2m4 0h2",
        key: "a",
        perm: "accounts.view",
        links: [
            { href: "/accounts", text: "Overview", perm: "accounts.analytics" },
            { href: "/accounts/expenses", text: "Expenses" },
            { href: "/accounts/gst", text: "GST returns", perm: "costs.view" },
            { href: "/accounts/valuation", text: "Valuation", perm: "costs.view" },
            { href: "/accounts/collections", text: "Collections" },
            { href: "/accounts/tally", text: "Tally export", perm: "costs.view" },
        ],
    },
    {
        href: "/advisor",
        text: "Advisor",
        icon: "M12 3a6 6 0 0 0-3 11v3h6v-3a6 6 0 0 0-3-11zM9.5 21h5",
        key: "v",
        links: [
            { href: "/advisor", text: "Decisions", perm: "reports.view" },
            { href: "/advisor/trust", text: "Trust score", perm: "reports.view" },
            { href: "/advisor/close-day", text: "Close day & leak watch", perm: "accounts.view" },
            { href: "/advisor/missions", text: "Team missions" },
        ],
    },
    { href: "/reports", text: "Reports", icon: "M5 21V10m7 11V3m7 18v-7", key: "r", perm: "reports.*", links: [
            { href: "/reports", text: "All reports" },
            { href: "/reports/saved", text: "Saved reports" },
            { href: "/reports/generate", text: "Generate report", perm: "reports.create" },
        ] },
    {
        href: "/access",
        text: "Access",
        icon: "M6 11h12v10H6zM9 11V7a3 3 0 0 1 6 0v4",
        key: "c",
        perm: "users.manage",
        links: [
            { href: "/access", text: "Roles & access" },
        ],
    },
    {
        href: "/settings",
        text: "Settings",
        icon: "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2",
        key: "g",
        links: [
            { href: "/settings", text: "General" },
            { href: "/settings/company", text: "Company & GST", perm: "settings.manage" },
            { href: "/settings/users", text: "Users & roles", perm: "users.manage" },
            { href: "/settings/branches", text: "Branches", perm: "settings.manage" },
            { href: "/settings/alerts", text: "Alerts", perm: "settings.manage" },
            { href: "/settings/import", text: "Import", perm: "settings.manage" },
            { href: "/settings/activity", text: "Activity log", perm: "settings.manage" },
            { href: "/settings/payments", text: "Payments setup", perm: "settings.manage" },
            { href: "/settings/plan", text: "Plan & billing", perm: "settings.manage" },
            { href: "/settings/shortcuts", text: "Shortcuts" },
            { href: "/settings/workflow", text: "Workflow map" },
        ],
    },
];
