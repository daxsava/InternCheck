"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { MAX_IMAGE_MB, readScreenshot } from "@/lib/ocr";
import { LockedPdfError, MAX_PDF_MB, isPdf, readPdf } from "@/lib/pdf";

/** The file some text came from. */
export interface Source {
  name: string;
  /** Anything the student should know about how it was read. */
  note?: string;
}

const retry = (pdf: boolean) => (pdf ? "Try a screenshot of it, or type the details." : "Try a clearer screenshot, or type the details.");

async function readFile(file: File, onProgress: (percent: number) => void): Promise<{ text: string; note?: string }> {
  if (!isPdf(file)) return { text: (await readScreenshot(file, onProgress)).text };
  const { text, pages, pagesRead } = await readPdf(file, onProgress);
  return { text, note: pages > pagesRead ? `Only the first ${pagesRead} of ${pages} pages were read.` : undefined };
}

/**
 * Takes a screenshot or PDF, reads it in the browser and passes the text straight on.
 * Files can be chosen, dropped on the box or pasted anywhere on the page.
 */
export function FilePicker({ label, busy, onReading, onText }: { label: string; busy: boolean; onReading?: (reading: boolean) => void; onText: (text: string, source: Source) => void }) {
  const [reading, setReading] = useState<{ name: string; preview?: string; percent: number }>();
  const [problem, setProblem] = useState<string>();
  const latest = useRef(0);
  const preview = reading?.preview;
  // Reading takes a moment, and the page may have changed by the time it is done.
  const useText = useRef(onText);
  useEffect(() => {
    useText.current = onText;
  });

  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  function stop() {
    latest.current++;
    setReading(undefined);
    onReading?.(false);
  }

  async function choose(file: File | undefined) {
    if (!file || busy || reading) return;
    setProblem(undefined);
    const pdf = isPdf(file);
    if (!pdf && !file.type.startsWith("image/")) return setProblem("Choose an image, such as a PNG or JPG, or a PDF.");
    const limit = pdf ? MAX_PDF_MB : MAX_IMAGE_MB;
    if (file.size > limit * 1024 * 1024) return setProblem(`Choose a file smaller than ${limit} MB.`);

    const turn = ++latest.current;
    const name = file.name || "Screenshot";
    setReading({ name, preview: pdf ? undefined : URL.createObjectURL(file), percent: 0 });
    onReading?.(true);
    try {
      const { text, note } = await readFile(file, (percent) => turn === latest.current && setReading((now) => now && { ...now, percent }));
      if (turn !== latest.current) return;
      stop();
      if (text.trim()) useText.current(text.trim(), { name, note });
      else setProblem(`We couldn't find any text in ${name}. ${retry(pdf)}`);
    } catch (error) {
      if (turn !== latest.current) return;
      stop();
      setProblem(error instanceof LockedPdfError ? "That PDF needs a password, so we can't read it. Open it yourself and use a screenshot instead." : `We couldn't read ${name}. ${retry(pdf)}`);
    }
  }

  const paste = useEffectEvent((event: ClipboardEvent) => {
    const file = event.clipboardData?.files[0];
    if (!file) return;
    event.preventDefault();
    void choose(file);
  });
  useEffect(() => {
    const listen = (event: ClipboardEvent) => paste(event);
    window.addEventListener("paste", listen);
    return () => window.removeEventListener("paste", listen);
  }, []);

  return (
    <div>
      {reading ? (
        <div className="scan flex min-h-24 items-center gap-4 rounded-xl bg-brand-soft p-4">
          {/* eslint-disable-next-line @next/next/no-img-element -- The image only exists in this browser. */}
          {preview ? <img src={preview} alt="" className="size-16 shrink-0 rounded-lg object-cover" /> : <FileIcon className="size-12 shrink-0 text-brand" />}
          <div className="min-w-0 flex-1">
            <p className="truncate font-bold">{reading.name}</p>
            <p className="text-sm">Reading it… {reading.percent}%</p>
          </div>
          <button type="button" onClick={stop} className="relative z-10 min-h-11 cursor-pointer px-2 font-bold text-brand underline">
            Cancel
          </button>
        </div>
      ) : (
        <div className="relative flex min-h-24 items-center gap-4 rounded-xl border-2 border-dashed border-[#8390b3] p-4 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-brand hover:border-brand hover:bg-brand-soft has-disabled:opacity-60">
          <FileIcon className="size-10 shrink-0 text-brand" />
          <div className="min-w-0">
            <label htmlFor="file" className="font-bold">
              {label}
            </label>
            <p id="file-hint" className="text-sm text-muted">
              Choose, drop or paste it. The file stays on your device, and we use only its words. Hide OTPs and account numbers first.
            </p>
          </div>
          {/* Covers the whole box, so a click or a dropped file anywhere in it works. */}
          <input
            id="file"
            type="file"
            accept="image/*,application/pdf,.pdf"
            aria-describedby="file-hint"
            disabled={busy}
            onChange={(event) => {
              void choose(event.target.files?.[0]);
              event.target.value = "";
            }}
            className="absolute inset-0 size-full cursor-pointer opacity-0 disabled:cursor-default"
          />
        </div>
      )}
      <p role="status" className="sr-only">
        {reading && `Reading ${reading.name}`}
      </p>
      <div role="alert">{problem && <p className="mt-3 break-words rounded-xl bg-danger-soft p-4 text-danger">{problem}</p>}</div>
    </div>
  );
}

export function FileIcon({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d="M14 3H6.5A1.5 1.5 0 0 0 5 4.5v15A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V8zM14 3v5h5M12 17.5v-6M9.5 14l2.5-2.5 2.5 2.5" />
    </svg>
  );
}
