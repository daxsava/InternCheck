"use client";

import { useRef, useState } from "react";
import { MAX_IMAGE_MB, readScreenshot } from "@/lib/ocr";

type State = { step: "idle" | "ready" } | { step: "reading"; percent: number } | { step: "failed"; message: string };

/** Picks a screenshot, reads it in the browser, and lets the student correct the text before using it. */
export function ScreenshotReader({ label, useLabel, onUse }: { label: string; useLabel: string; onUse: (text: string) => void }) {
  const [state, setState] = useState<State>({ step: "idle" });
  const [text, setText] = useState("");
  const latest = useRef(0);

  async function read(file: File | undefined) {
    if (!file) return;
    const turn = ++latest.current;
    if (!file.type.startsWith("image/")) return setState({ step: "failed", message: "Choose an image, such as a PNG or JPG." });
    if (file.size > MAX_IMAGE_MB * 1024 * 1024) return setState({ step: "failed", message: `Choose an image smaller than ${MAX_IMAGE_MB} MB.` });
    setState({ step: "reading", percent: 0 });
    try {
      const found = await readScreenshot(file, (percent) => turn === latest.current && setState({ step: "reading", percent }));
      if (turn !== latest.current) return;
      if (!found) return setState({ step: "failed", message: "We couldn't find any text in that image. Try a sharper screenshot, or type the details." });
      setText(found);
      setState({ step: "ready" });
    } catch {
      if (turn === latest.current) setState({ step: "failed", message: "We couldn't read that image. Try another one, or type the details." });
    }
  }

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
        accept="image/*"
        aria-describedby="screenshot-hint"
        disabled={state.step === "reading"}
        onChange={(event) => {
          void read(event.target.files?.[0]);
          event.target.value = "";
        }}
        className="mt-3 block w-full rounded-xl border-2 border-dashed border-[#8390b3] p-3 text-sm file:mr-3 file:min-h-11 file:cursor-pointer file:rounded-full file:border-0 file:bg-brand-soft file:px-5 file:font-bold file:text-brand hover:border-brand"
      />
      <div role="status" className="mt-2 text-sm">
        {state.step === "reading" && `Reading the screenshot… ${state.percent}%`}
        {state.step === "failed" && <p className="font-medium text-danger">{state.message}</p>}
      </div>
      {state.step === "ready" && (
        <div className="mt-2">
          <label htmlFor="screenshot-text" className="font-medium">
            Check the text we found
          </label>
          <p className="text-sm text-muted">Fix any mistakes and remove anything private.</p>
          <textarea id="screenshot-text" rows={8} value={text} onChange={(event) => setText(event.target.value)} className="field" />
          <div className="mt-3 flex flex-wrap gap-3">
            <button
              type="button"
              className="button-quiet"
              disabled={!text.trim()}
              onClick={() => {
                onUse(text);
                setText("");
                setState({ step: "idle" });
              }}
            >
              {useLabel}
            </button>
            <button
              type="button"
              className="min-h-11 cursor-pointer px-2 font-medium text-muted underline"
              onClick={() => {
                setText("");
                setState({ step: "idle" });
              }}
            >
              Discard
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
