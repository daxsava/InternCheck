"use client";

import { useEffect, useState } from "react";
import { Stamp } from "@/components/check-result";
import type { ChatStep } from "./examples";

const SCAN_MS = 950;
const READ_MS = 1500;

function Marked({ text, marks, on }: { text: string; marks: string[]; on: boolean }) {
  if (!on || marks.length === 0) return text;
  const pattern = new RegExp(`(${marks.map((mark) => mark.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`);
  return text.split(pattern).map((part, i) =>
    marks.includes(part) ? (
      <mark key={i} className="marked swipe font-bold">
        {part}
      </mark>
    ) : (
      part
    ),
  );
}

/** Plays a scam chat one message at a time, with the detector's verdict after each. */
export function LiveScan({ steps }: { steps: ChatStep[] }) {
  // Each message has two beats: scanning it (even), then its verdict (odd).
  const [beat, setBeat] = useState(0);
  const [playing, setPlaying] = useState(true);
  const last = steps.length * 2 - 1;
  const current = Math.floor(beat / 2);
  const scanning = beat % 2 === 0;
  const finished = beat >= last;

  useEffect(() => {
    if (!playing || finished) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = setTimeout(() => setBeat(still ? last : beat + 1), still ? 0 : scanning ? SCAN_MS : READ_MS);
    return () => clearTimeout(timer);
  }, [beat, playing, finished, scanning, last]);

  const judged = scanning ? current - 1 : current;
  const verdict = judged >= 0 ? steps[judged] : undefined;

  return (
    <section aria-label="Example: the bot checks a scam chat" className="sheet rounded-[1.75rem] bg-paper p-4 text-ink shadow-[0_30px_60px_-20px_rgb(5_14_60/0.7)] sm:p-5">
      <div className="flex items-center justify-between gap-3 px-1">
        <p className="font-bold">
          HR Team <span className="block text-sm font-medium text-muted">Example chat</span>
        </p>
        <button
          type="button"
          onClick={() => {
            if (finished) setBeat(0);
            setPlaying(finished || !playing);
          }}
          className="min-h-11 cursor-pointer rounded-full px-4 text-sm font-bold text-brand hover:bg-brand-soft"
        >
          {finished ? "Replay" : playing ? "Pause" : "Play"}
        </button>
      </div>
      <ol className="mt-3 space-y-2.5">
        {steps.map((step, i) => (
          <li key={i} className={i <= current ? "rise" : "invisible"}>
            <p className={`w-fit max-w-[92%] rounded-2xl rounded-tl-sm bg-card px-4 py-2.5 shadow-sm ${i === current && scanning ? "scan" : ""}`}>
              <Marked text={step.text} marks={step.marks} on={i < current || (i === current && !scanning)} />
            </p>
          </li>
        ))}
      </ol>
      <div className="mt-4 min-h-32 rounded-2xl bg-card p-4">
        {verdict ? (
          <>
            <p className="text-xl">
              <Stamp key={verdict.result} result={verdict.result} />
            </p>
            <p className="mt-3 font-medium">{verdict.reason}</p>
          </>
        ) : (
          <p className="font-medium text-muted">The bot is reading the first message…</p>
        )}
      </div>
    </section>
  );
}
