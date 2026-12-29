"use client";

import { type Box, type ReadLine, findMessageArea, quality, toText, within } from "./ocr-layout";

export const MAX_IMAGE_MB = 10;
const MIN_SIDE = 1000;
const MAX_SIDE = 4000;
const PADDING = 24;

/** An area as shares of the image, from 0 to 1, so it fits any display size. */
export type Area = Box;
export const WHOLE_IMAGE: Area = { x0: 0, y0: 0, x1: 1, y1: 1 };

export interface Reading {
  text: string;
  area: Area;
}

function newCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width);
  canvas.height = Math.round(height);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser cannot draw images");
  return { canvas, context };
}

/** Small screenshots are enlarged, because the reader needs letters of a decent size. */
async function draw(file: File): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(file);
  const longest = Math.max(bitmap.width, bitmap.height);
  const scale = longest < MIN_SIDE ? Math.min(3, MIN_SIDE / longest) : Math.min(1, MAX_SIDE / longest);
  const { canvas, context } = newCanvas(bitmap.width * scale, bitmap.height * scale);
  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas;
}

/** Cuts out the area and adds a margin in its own background colour, since the reader misses text at the edge. */
function cut(image: HTMLCanvasElement, box: Box): HTMLCanvasElement {
  const { canvas, context } = newCanvas(box.x1 - box.x0 + PADDING * 2, box.y1 - box.y0 + PADDING * 2);
  const [red, green, blue] = image.getContext("2d")!.getImageData(Math.floor(box.x0), Math.floor(box.y0), 1, 1).data;
  context.fillStyle = `rgb(${red} ${green} ${blue})`;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, box.x0, box.y0, box.x1 - box.x0, box.y1 - box.y0, PADDING, PADDING, box.x1 - box.x0, box.y1 - box.y0);
  return canvas;
}

/**
 * Reads the message in a screenshot, inside the browser. The image is never sent anywhere.
 * Without an area it first looks over the whole image to find the message, then reads that part again on its own.
 */
export async function readScreenshot(file: File, onProgress: (percent: number) => void, chosen?: Area): Promise<Reading> {
  const image = await draw(file);
  const { PSM, createWorker } = await import("tesseract.js");
  let done = 0;
  const worker = await createWorker("eng", 1, {
    workerPath: "/ocr/worker.min.js",
    corePath: "/ocr",
    langPath: "/ocr",
    workerBlobURL: false,
    logger: ({ status, progress }) => {
      if (status === "recognizing text") onProgress(Math.round(chosen ? progress * 100 : done + progress * (done === 0 ? 70 : 30)));
    },
  });
  async function read(canvas: HTMLCanvasElement): Promise<ReadLine[]> {
    const { data } = await worker.recognize(canvas, {}, { text: false, blocks: true });
    return (data.blocks ?? []).flatMap((block) => block.paragraphs.flatMap((paragraph) => paragraph.lines.map((line) => line.words)));
  }

  try {
    let box: Box | null = chosen ? { x0: chosen.x0 * image.width, y0: chosen.y0 * image.height, x1: chosen.x1 * image.width, y1: chosen.y1 * image.height } : null;
    let first: ReadLine[] = [];
    if (!box) {
      first = await read(image);
      box = findMessageArea(first, image.width, image.height);
      if (!box) return { text: toText(first), area: WHOLE_IMAGE };
      first = within(first, box);
      done = 70;
    }
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_COLUMN });
    const second = await read(cut(image, box));
    return {
      text: toText(quality(second) >= quality(first) * 0.97 ? second : first),
      area: { x0: box.x0 / image.width, y0: box.y0 / image.height, x1: box.x1 / image.width, y1: box.y1 / image.height },
    };
  } finally {
    await worker.terminate();
  }
}
