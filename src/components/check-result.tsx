import { GOOD_TO_GO_NOTE, RESULT_LABELS, type Result } from "@/lib/detector/labels";

const LOOK: Record<Result, { text: string; soft: string; icon: string }> = {
  SCAM: { text: "text-danger", soft: "bg-danger-soft", icon: "M8.2 2.5h7.6l5.7 5.7v7.6l-5.7 5.7H8.2l-5.7-5.7V8.2zM8.5 8.5l7 7M15.5 8.5l-7 7" },
  MIGHT_BE_SCAM: { text: "text-warn", soft: "bg-warn-soft", icon: "M12 3 2.5 20h19zM12 9.5v5M12 17.2v.1" },
  CANT_SAY: { text: "text-wait", soft: "bg-wait-soft", icon: "M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 0 1 19 0M9.3 9.2a2.8 2.8 0 1 1 3.9 2.6c-.8.4-1.2.9-1.2 1.9M12 17v.1" },
  GOOD_TO_GO: { text: "text-good", soft: "bg-good-soft", icon: "M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 0 1 19 0M7.8 12.4l2.9 2.9 5.6-6" },
};

function Icon({ result, className }: { result: Result; className: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d={LOOK[result].icon} />
    </svg>
  );
}

export function ResultLabel({ result }: { result: Result }) {
  return (
    <span className={`inline-flex items-center gap-1.5 text-sm font-semibold ${LOOK[result].text}`}>
      <Icon result={result} className="size-4 shrink-0" />
      {RESULT_LABELS[result]}
    </span>
  );
}

export interface ShownCheck {
  result: Result;
  reasons: { id: string; severity: "strong" | "warning"; reason: string }[];
  missing: string[];
  riskScore: number | null;
}

/** The verdict as a rubber stamp. */
export function Stamp({ result, className = "" }: { result: Result; className?: string }) {
  return (
    <span className={`stamp stamp-in ${LOOK[result].text} ${className}`}>
      <Icon result={result} className="size-[1.15em] shrink-0" />
      {RESULT_LABELS[result]}
    </span>
  );
}

const TICKS = Array.from({ length: 25 }, (_, i) => i);

/** The result, with its reasons before the score. */
export function CheckSummary({ check, headingRef, children }: { check: ShownCheck; headingRef?: React.Ref<HTMLHeadingElement>; children?: React.ReactNode }) {
  const look = LOOK[check.result];
  // A low wording score next to a warning reads as "probably fine", so it is only shown when it agrees.
  const showScore = check.reasons.length === 0 || check.reasons.some(({ id }) => id === "model_high" || id === "model_medium");
  const reasons = [...check.reasons].sort((a, b) => Number(b.severity === "strong") - Number(a.severity === "strong"));
  return (
    <section aria-label="Check result" className={`rise rounded-2xl p-5 sm:p-6 ${look.soft}`}>
      <h2 ref={headingRef} tabIndex={headingRef ? -1 : undefined} className="w-fit text-xl sm:text-2xl">
        <Stamp result={check.result} />
      </h2>
      {check.result === "GOOD_TO_GO" && <p className="mt-4 font-medium">{GOOD_TO_GO_NOTE}</p>}
      {reasons.length > 0 && (
        <>
          <h3 className="mt-5 text-lg font-bold">Why</h3>
          <ul className="mt-2 space-y-2">
            {reasons.map((reason) => (
              <li key={reason.id + reason.reason} className={`break-words rounded-xl bg-card px-4 py-3 ${reason.severity === "strong" ? "font-bold" : ""}`}>
                {reason.reason}
              </li>
            ))}
          </ul>
        </>
      )}
      {check.missing.length > 0 && (
        <>
          <h3 className="mt-5 text-lg font-bold">What&apos;s missing</h3>
          <ul className="mt-2 list-disc space-y-1.5 pl-5">
            {check.missing.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </>
      )}
      {showScore && check.riskScore !== null && (
        <div aria-hidden="true" className="mt-5 flex gap-[3px]">
          {TICKS.map((tick) => (
            <span key={tick} className={`h-4 flex-1 rounded-[2px] ${tick * 4 < check.riskScore! ? "bg-ink" : "bg-ink/15"}`} />
          ))}
        </div>
      )}
      <p className="mt-2 text-sm">
        {check.riskScore === null
          ? "Risk score: not enough text to score"
          : showScore
            ? `Risk score from the wording alone: ${check.riskScore} out of 100`
            : "The wording looks ordinary. The reasons above are what matter."}
      </p>
      {children}
    </section>
  );
}
