"use client";

import { WHOLE_IMAGE, readScreenshot } from "./ocr";
import { linesToText, looksScanned, withHiddenLinks } from "./pdf-text";

export const MAX_PDF_PAGES = 10;
export const MAX_PDF_MB = 25;
const SCAN_WIDTH = 1700;
const FILES = "/ocr/pdf";

export interface PdfReading {
  text: string;
  pages: number;
  pagesRead: number;
  /** True when some of it was a picture, so letters and amounts may be misread. */
  scanned: boolean;
}

export class LockedPdfError extends Error {}

export const isPdf = (file: File) => file.type === "application/pdf" || /\.pdf$/i.test(file.name);

/** Reads a PDF inside the browser. The file is never sent anywhere. Scanned pages go through the screenshot reader. */
export async function readPdf(file: File, onProgress: (percent: number) => void): Promise<PdfReading> {
  // The build for older browsers, because many phones are not up to date.
  const { GlobalWorkerOptions, getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  GlobalWorkerOptions.workerSrc = `${FILES}/pdf.worker.min.mjs`;
  const task = getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    cMapUrl: `${FILES}/cmaps/`,
    standardFontDataUrl: `${FILES}/standard_fonts/`,
    wasmUrl: `${FILES}/wasm/`,
  });
  try {
    const pdf = await task.promise;
    const pagesRead = Math.min(pdf.numPages, MAX_PDF_PAGES);
    const texts: string[] = [];
    let scanned = false;
    for (let number = 1; number <= pagesRead; number++) {
      const progress = (share: number) => onProgress(Math.round(((number - 1 + share) / pagesRead) * 100));
      progress(0);
      const page = await pdf.getPage(number);
      const [content, notes] = await Promise.all([page.getTextContent(), page.getAnnotations()]);
      const pieces = content.items.flatMap((item) => ("str" in item ? [{ str: item.str, hasEOL: item.hasEOL, x: item.transform[4] as number, y: item.transform[5] as number, width: item.width, height: item.height }] : []));
      let text = linesToText(pieces);
      if (looksScanned(text)) {
        const viewport = page.getViewport({ scale: SCAN_WIDTH / page.getViewport({ scale: 1 }).width });
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(viewport.width);
        canvas.height = Math.round(viewport.height);
        // Drawing for "display" stops while the tab is in the background. Drawing for "print" doesn't.
        await page.render({ canvas, viewport, intent: "print" }).promise;
        const picture = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
        if (!picture) throw new Error("This browser cannot draw the page");
        const read = await readScreenshot(new File([picture], "page.png", { type: "image/png" }), (percent) => progress(percent / 100), WHOLE_IMAGE);
        if (read.text.length > text.length) {
          text = read.text;
          scanned = true;
        }
      }
      texts.push(withHiddenLinks(text, notes.map((note: { url?: string }) => note.url)));
      page.cleanup();
    }
    onProgress(100);
    return { text: texts.filter((text) => text.trim()).join("\n\n"), pages: pdf.numPages, pagesRead, scanned };
  } catch (error) {
    if (error instanceof Error && error.name === "PasswordException") throw new LockedPdfError();
    throw error;
  } finally {
    await task.destroy();
  }
}
