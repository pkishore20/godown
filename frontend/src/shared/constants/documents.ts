import type { DocType, PartyType } from "../types";

export type DocMeta = {
    title: string;
    one: string;
    module: "sales" | "purchases";
    party: PartyType;
    /** Papers that can be raised from this one. */
    next: DocType[];
    print: string;
};

export const DOCS: Record<DocType, DocMeta> = {
    quotation: {
        title: "Quotations",
        one: "Quotation",
        module: "sales",
        party: "customer",
        next: ["sales_order", "invoice"],
        print: "Quotation",
    },
    sales_order: {
        title: "Sales orders",
        one: "Sales order",
        module: "sales",
        party: "customer",
        next: ["delivery_challan", "invoice"],
        print: "Sales order",
    },
    delivery_challan: {
        title: "Delivery challans",
        one: "Delivery challan",
        module: "sales",
        party: "customer",
        next: ["invoice"],
        print: "Delivery challan",
    },
    invoice: { title: "Invoices", one: "Invoice", module: "sales", party: "customer", next: ["credit_note"], print: "Tax invoice" },
    credit_note: {
        title: "Returns & credit notes",
        one: "Credit note",
        module: "sales",
        party: "customer",
        next: [],
        print: "Credit note",
    },
    purchase_order: {
        title: "Purchase orders",
        one: "Purchase order",
        module: "purchases",
        party: "supplier",
        next: ["goods_receipt", "bill"],
        print: "Purchase order",
    },
    goods_receipt: {
        title: "Goods receipts",
        one: "Goods receipt",
        module: "purchases",
        party: "supplier",
        next: ["bill"],
        print: "Goods receipt note",
    },
    bill: { title: "Bills", one: "Bill", module: "purchases", party: "supplier", next: ["debit_note"], print: "Purchase bill" },
    debit_note: { title: "Debit notes", one: "Debit note", module: "purchases", party: "supplier", next: [], print: "Debit note" },
};

export const docPath = (type: DocType, rest: number | string = "") => `/${DOCS[type].module}/${type}${rest === "" ? "" : `/${rest}`}`;
