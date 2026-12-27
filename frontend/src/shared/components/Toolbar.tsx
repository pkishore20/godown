"use client";
import { createContext, useContext, type ReactNode } from "react";
import { createPortal } from "react-dom";

/** The line beside the breadcrumbs, where a page's search, filter, export and create controls sit. */
export const ToolbarContext = createContext<{ slot: HTMLElement | null; crumb: string }>({ slot: null, crumb: "" });

export const useToolbar = () => useContext(ToolbarContext);

/** Renders its children on that line, or in place where there is none. */
export function InToolbar({ children }: { children: ReactNode }) {
    const { slot } = useToolbar();
    return slot ? createPortal(children, slot) : <>{children}</>;
}
