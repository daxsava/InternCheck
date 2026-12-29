/** Copies the screenshot and PDF readers into public/ocr, so the browser loads it from this site and nowhere else. */
import { copyFileSync, cpSync, mkdirSync } from "node:fs";

mkdirSync("public/ocr/pdf", { recursive: true });
const files = {
  "tesseract.js/dist/worker.min.js": "worker.min.js",
  "tesseract.js-core/tesseract-core-lstm.wasm.js": "tesseract-core-lstm.wasm.js",
  "tesseract.js-core/tesseract-core-simd-lstm.wasm.js": "tesseract-core-simd-lstm.wasm.js",
  "tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js": "tesseract-core-relaxedsimd-lstm.wasm.js",
  "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz": "eng.traineddata.gz",
  "pdfjs-dist/legacy/build/pdf.worker.min.mjs": "pdf/pdf.worker.min.mjs",
};
for (const [from, to] of Object.entries(files)) copyFileSync(`node_modules/${from}`, `public/ocr/${to}`);
for (const folder of ["cmaps", "standard_fonts", "wasm"]) cpSync(`node_modules/pdfjs-dist/${folder}`, `public/ocr/pdf/${folder}`, { recursive: true });
