/** The text of an uploaded bill, read in the browser: the file is sent nowhere. */

export const MAX_BYTES = 2 * 1024 * 1024;
export const ACCEPTS = ["application/pdf", "image/jpeg", "image/png"];
const ASSETS = "/ocr";

/** Why a file cannot be used, or null when it can. */
export function problemWith(file: File): string | null {
    if (!ACCEPTS.includes(file.type)) return "Upload a PDF, JPG or PNG file.";
    if (file.size > MAX_BYTES) return `This file is larger than 2 MB (${Math.ceil(file.size / 1024)} KB). Upload a smaller one.`;
    if (!file.size) return "This file is empty.";
    return null;
}

async function recognise(images: (File | HTMLCanvasElement)[]): Promise<string> {
    const { createWorker, PSM } = await import("tesseract.js");
    const worker = await createWorker("eng", 1, { workerPath: `${ASSETS}/worker.min.js`, corePath: ASSETS, langPath: ASSETS });
    try {
        // Read as one column. Left to itself the engine skips a ruled table altogether.
        await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_COLUMN });
        const pages: string[] = [];
        for (const image of images) pages.push((await worker.recognize(image)).data.text);
        return pages.join("\n");
    } finally {
        await worker.terminate();
    }
}

async function readPdf(file: File): Promise<string> {
    const pdfjs = await import("pdfjs-dist");
    pdfjs.GlobalWorkerOptions.workerSrc = `${ASSETS}/pdf.worker.min.mjs`;
    const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
    const numbers = Array.from({ length: Math.min(pdf.numPages, 3) }, (_, i) => i + 1);

    const text: string[] = [];
    for (const n of numbers) {
        const { items } = await (await pdf.getPage(n)).getTextContent();
        // Pieces at the same height are one line, read left to right.
        const rows = new Map<number, { x: number; str: string }[]>();
        for (const item of items) {
            if (!("str" in item) || !item.str.trim()) continue;
            const y = Math.round(item.transform[5] / 3);
            rows.set(y, [...(rows.get(y) ?? []), { x: item.transform[4], str: item.str }]);
        }
        for (const [, row] of [...rows].sort((a, b) => b[0] - a[0])) text.push(row.sort((a, b) => a.x - b.x).map((p) => p.str).join(" "));
    }
    if (text.join("").length > 40) return text.join("\n");

    // A scanned PDF holds only pictures of its pages.
    const pages: HTMLCanvasElement[] = [];
    for (const n of numbers) {
        const page = await pdf.getPage(n);
        const viewport = page.getViewport({ scale: 2 });
        const canvas = document.createElement("canvas");
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        await page.render({ canvasContext: canvas.getContext("2d")!, viewport }).promise;
        pages.push(canvas);
    }
    return recognise(pages);
}

export const readBill = (file: File) => (file.type === "application/pdf" ? readPdf(file) : recognise([file]));
