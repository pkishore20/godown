// Copies what reading a bill needs into public/ocr, so the browser fetches nothing from outside.
import { copyFileSync, mkdirSync, readdirSync } from "node:fs";

const to = "public/ocr";
const core = "node_modules/tesseract.js-core";
mkdirSync(to, { recursive: true });

const files = [
    "node_modules/pdfjs-dist/build/pdf.worker.min.mjs",
    "node_modules/tesseract.js/dist/worker.min.js",
    "node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
    ...readdirSync(core)
        .filter((f) => f.includes("-lstm") && f.endsWith(".wasm.js"))
        .map((f) => `${core}/${f}`),
];
for (const file of files) copyFileSync(file, `${to}/${file.split("/").pop()}`);
