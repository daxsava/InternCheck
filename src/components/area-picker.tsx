"use client";

import { useRef, useState } from "react";
import type { Area } from "@/lib/ocr";

const SMALLEST = 0.03;
const share = (value: number) => Math.min(1, Math.max(0, value));

/** The screenshot with the part that was read marked. When `drawing`, dragging marks a new part. */
export function AreaPicker({ src, area, drawing, onPick }: { src: string; area: Area; drawing: boolean; onPick: (area: Area) => void }) {
  const [draft, setDraft] = useState<Area>();
  const from = useRef<{ x: number; y: number }>(null);
  const shown = draft ?? area;

  function point(event: React.PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    return { x: share((event.clientX - box.left) / box.width), y: share((event.clientY - box.top) / box.height) };
  }
  function marked(event: React.PointerEvent<HTMLDivElement>): Area | undefined {
    if (!from.current) return undefined;
    const { x, y } = point(event);
    return { x0: Math.min(x, from.current.x), y0: Math.min(y, from.current.y), x1: Math.max(x, from.current.x), y1: Math.max(y, from.current.y) };
  }
  function finish(event: React.PointerEvent<HTMLDivElement>) {
    // Worked out from this event, because a quick drag can end before the last move is drawn.
    const picked = marked(event);
    from.current = null;
    setDraft(undefined);
    if (picked && picked.x1 - picked.x0 > SMALLEST && picked.y1 - picked.y0 > SMALLEST) onPick(picked);
  }

  return (
    <div
      className={`relative w-fit select-none overflow-hidden rounded-xl ${drawing ? "cursor-crosshair touch-none outline-3 outline-brand" : ""}`}
      onPointerDown={(event) => {
        if (!drawing) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        from.current = point(event);
      }}
      onPointerMove={(event) => setDraft(marked(event))}
      onPointerUp={finish}
      onPointerCancel={() => {
        from.current = null;
        setDraft(undefined);
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- The image only exists in this browser. */}
      <img src={src} alt="Your screenshot, with the part we read marked" draggable={false} className="block max-h-[60vh] max-w-full" />
      <div
        className="pointer-events-none absolute border-[3px] border-marker shadow-[0_0_0_9999px_rgb(14_22_51/0.55)]"
        style={{ left: `${shown.x0 * 100}%`, top: `${shown.y0 * 100}%`, width: `${(shown.x1 - shown.x0) * 100}%`, height: `${(shown.y1 - shown.y0) * 100}%` }}
      />
    </div>
  );
}
