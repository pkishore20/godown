export type PrintSize = "a4" | "roll";

export const PRINT_SIZES: [PrintSize, string][] = [
    ["a4", "A4"],
    ["roll", "Thermal"],
];

/** Prints the page on the chosen paper by setting the page size just for this print. */
export function printAs(size: PrintSize) {
    const style = document.createElement("style");
    style.textContent = size === "roll" ? "@page { size: 80mm 80mm; margin: 0; }" : "@page { size: A4; margin: 12mm; }";
    document.head.appendChild(style);
    const done = () => {
        style.remove();
        window.removeEventListener("afterprint", done);
    };
    window.addEventListener("afterprint", done);
    window.print();
}

/**
 * Prints a print page straight away, without opening a tab: it loads in a hidden frame that
 * prints itself (the page is asked with auto=1) and tells us when it is done.
 */
export function printInFrame(path: string) {
    const frame = document.createElement("iframe");
    frame.setAttribute("aria-hidden", "true");
    frame.style.cssText = "position:fixed;left:-10000px;top:0;width:900px;height:700px;border:0;";
    frame.src = path;
    const done = (e: MessageEvent) => {
        if (e.source !== frame.contentWindow || e.data !== "print-done") return;
        window.removeEventListener("message", done);
        frame.remove();
    };
    window.addEventListener("message", done);
    document.body.appendChild(frame);
    // If the dialog never reports back, do not leave the frame behind.
    setTimeout(() => frame.remove(), 5 * 60 * 1000);
}

/** In a print page opened with auto=1: print once the paper is on screen, then say so. */
export function autoPrint(size: PrintSize, ready: boolean) {
    if (!ready || new URLSearchParams(window.location.search).get("auto") !== "1") return;
    const style = document.createElement("style");
    style.textContent = size === "roll" ? "@page { size: 80mm 80mm; margin: 0; }" : "@page { size: A4; margin: 12mm; }";
    document.head.appendChild(style);
    window.addEventListener("afterprint", () => window.parent.postMessage("print-done", window.location.origin), { once: true });
    // Let the paper lay out before the dialog opens.
    setTimeout(() => window.print(), 300);
}
