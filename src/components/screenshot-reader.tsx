"use client";

import { useEffect, useRef, useState } from "react";
import { AreaPicker } from "@/components/area-picker";
import { type Area, MAX_IMAGE_MB, WHOLE_IMAGE, readScreenshot } from "@/lib/ocr";
import { LockedPdfError, MAX_PDF_MB, type PdfReading, isPdf, readPdf } from "@/lib/pdf";

type State = { step: "idle" | "ready" } | { step: "reading"; percent: number } | { step: "failed"; message: string };
interface Picture {
  file: File;
  url: string;
  area: Area;
}

/** Picks a screenshot or PDF, finds and reads the message in the browser, and lets the student correct it before using it. */
export function ScreenshotReader({ label, useLabel, onUse }: { label: string; useLabel: string; onUse: (text: string) => void }) {
  const [state, setState] = useState<State>({ step: "idle" });
  const [text, setText] = useState("");
  const [picture, setPicture] = useState<Picture>();
  const [pdf, setPdf] = useState<{ name: string; reading?: PdfReading }>();
  const [drawing, setDrawing] = useState(false);
  const latest = useRef(0);
  const url = picture?.url;

  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);

  function reset() {
    latest.current++;
    setPicture(undefined);
    setPdf(undefined);
    setDrawing(false);
    setText("");
    setState({ step: "idle" });
  }

  function choose(file: File | undefined) {
    if (!file) return;
    reset();
    if (!isPdf(file) && !file.type.startsWith("image/")) return setState({ step: "failed", message: "Choose an image, such as a PNG or JPG, or a PDF." });
    const limit = isPdf(file) ? MAX_PDF_MB : MAX_IMAGE_MB;
    if (file.size > limit * 1024 * 1024) return setState({ step: "failed", message: `Choose a file smaller than ${limit} MB.` });
    if (isPdf(file)) return void readDocument(file);
    void read({ file, url: URL.createObjectURL(file), area: WHOLE_IMAGE });
  }

  async function readDocument(file: File) {
    const turn = ++latest.current;
    setPdf({ name: file.name });
    setState({ step: "reading", percent: 0 });
    try {
      const reading = await readPdf(file, (percent) => turn === latest.current && setState({ step: "reading", percent }));
      if (turn !== latest.current) return;
      if (!reading.text) return setState({ step: "failed", message: "We couldn't find any text in that PDF. Try a screenshot of it, or type the details." });
      setPdf({ name: file.name, reading });
      setText(reading.text);
      setState({ step: "ready" });
    } catch (error) {
      if (turn !== latest.current) return;
      const locked = error instanceof LockedPdfError;
      setState({ step: "failed", message: locked ? "That PDF needs a password, so we can't read it. Open it yourself and use a screenshot instead." : "We couldn't read that PDF. Try a screenshot of it, or type the details." });
    }
  }

  async function read(next: Picture, area?: Area) {
    const turn = ++latest.current;
    setPicture(area ? { ...next, area } : next);
    setDrawing(false);
    setState({ step: "reading", percent: 0 });
    try {
      const found = await readScreenshot(next.file, (percent) => turn === latest.current && setState({ step: "reading", percent }), area);
      if (turn !== latest.current) return;
      setPicture({ ...next, area: found.area });
      if (!found.text) return setState({ step: "failed", message: "We couldn't find any text there. Choose another part, try a sharper screenshot, or type the details." });
      setText(found.text);
      setState({ step: "ready" });
    } catch {
      if (turn !== latest.current) return;
      setPicture(undefined);
      setState({ step: "failed", message: "We couldn't read that image. Try another one, or type the details." });
    }
  }

  const reading = state.step === "reading";
  return (
    <div>
      <label htmlFor="screenshot" className="font-bold">
        {label}
      </label>
      <p id="screenshot-hint" className="text-sm text-muted">
        It&apos;s read on your device and never uploaded. Hide any OTPs and account numbers first.
      </p>
      <input
        id="screenshot"
        type="file"
        accept="image/*,application/pdf,.pdf"
        aria-describedby="screenshot-hint"
        disabled={reading}
        onChange={(event) => {
          choose(event.target.files?.[0]);
          event.target.value = "";
        }}
        className="mt-3 block w-full rounded-xl border-2 border-dashed border-[#8390b3] p-3 text-sm file:mr-3 file:min-h-11 file:cursor-pointer file:rounded-full file:border-0 file:bg-brand-soft file:px-5 file:font-bold file:text-brand hover:border-brand"
      />
      {picture && (
        <div className="mt-4">
          <div className={reading ? "scan w-fit rounded-xl" : ""}>
            <AreaPicker src={picture.url} area={picture.area} drawing={drawing} onPick={(area) => void read(picture, area)} />
          </div>
          {!reading && (
            <>
              <p className="mt-2 text-sm">{drawing ? "Drag across the message to mark it." : "We read the bright part. Is that the whole message?"}</p>
              <div className="mt-2 flex flex-wrap gap-x-5">
                <button type="button" onClick={() => setDrawing(!drawing)} className="min-h-11 cursor-pointer font-bold text-brand underline">
                  {drawing ? "Cancel" : "Choose a different part"}
                </button>
                <button type="button" onClick={() => void read(picture, WHOLE_IMAGE)} className="min-h-11 cursor-pointer font-bold text-brand underline">
                  Read the whole image
                </button>
              </div>
            </>
          )}
        </div>
      )}
      <div role="status" className="mt-2 text-sm">
        {state.step === "reading" && `Reading the ${pdf ? "PDF" : "screenshot"}… ${state.percent}%`}
        {state.step === "failed" && <p className="font-medium text-danger">{state.message}</p>}
      </div>
      {state.step === "ready" && (
        <div className="mt-2">
          <label htmlFor="screenshot-text" className="font-bold">
            Check the text we found
          </label>
          {pdf?.reading && (
            <p className="break-words text-sm">
              From <strong>{pdf.name}</strong>
              {pdf.reading.pages > pdf.reading.pagesRead && `. It has ${pdf.reading.pages} pages, and we read only the first ${pdf.reading.pagesRead}`}
            </p>
          )}
          <p className="text-sm text-muted">{pdf?.reading?.scanned === false ? "" : "Check amounts first, because ₹ is easy to misread. "}Remove anything private.</p>
          <textarea id="screenshot-text" rows={10} value={text} onChange={(event) => setText(event.target.value)} className="field" />
          <div className="mt-3 flex flex-wrap gap-3">
            <button
              type="button"
              className="button-quiet"
              disabled={!text.trim()}
              onClick={() => {
                onUse(text);
                reset();
              }}
            >
              {useLabel}
            </button>
            <button type="button" className="min-h-11 cursor-pointer px-2 font-medium text-muted underline" onClick={reset}>
              Discard
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
