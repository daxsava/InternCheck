import Link from "next/link";
import { ResultLabel } from "@/components/check-result";
import { SampleTag } from "@/components/sample-tag";
import type { Result } from "@/lib/detector/labels";

/** Each field has its own paper, so the board can be scanned by colour. */
const PAPER: Record<string, string> = {
  Software: "bg-flyer-sky", Data: "bg-flyer-yellow", Design: "bg-flyer-pink", Mechanical: "bg-flyer-orange", Electrical: "bg-flyer-mint",
  Civil: "bg-flyer-orange", Chemical: "bg-flyer-mint", Energy: "bg-flyer-mint", Business: "bg-flyer-sky", Marketing: "bg-flyer-pink",
  Finance: "bg-flyer-mint", Content: "bg-flyer-yellow", Research: "bg-flyer-sky",
};
export const paperFor = (field: string | null | undefined) => PAPER[field ?? ""] ?? "bg-flyer-white";

const TABS = [0, 1, 2, 3, 4, 5, 6, 7];

export interface FlyerProps {
  role: string;
  company: string;
  stipend: string | null;
  place: string;
  field: string | null;
  deadline: string;
  href?: string;
  isDemo?: boolean;
  result?: Result;
  postedBy?: string;
  warning?: string;
}

export function Flyer({ role, company, stipend, place, field, deadline, href, isDemo, result, postedBy, warning }: FlyerProps) {
  const paper = paperFor(field);
  // Someone has always torn off a tab or two. Which ones depends on the role, so it never changes.
  const torn = role.length % 5;
  return (
    <div className="flyer sheet h-full text-ink">
      <div className={`flex flex-1 flex-col px-5 pb-4 pt-7 ${paper}`}>
        <h2 className="poster break-words text-[2.1rem]">
          {href ? (
            <Link href={href} className="after:absolute after:inset-0">
              {role}
            </Link>
          ) : (
            role
          )}
        </h2>
        <p className="mt-2 break-words font-semibold">
          {company}
          {isDemo && <SampleTag />}
        </p>
        <p className="mt-5 break-words text-xl font-extrabold">{stipend}</p>
        <p className="break-words text-sm font-medium">{place}</p>
        <p className="text-sm font-medium">{deadline}</p>
        {warning && <p className="mt-3 rounded-lg bg-danger px-3 py-2 text-sm font-bold text-white">{warning}</p>}
        {(result || postedBy) && (
          <div className="mt-auto flex flex-wrap items-center justify-between gap-x-4 gap-y-1 pt-5 text-sm">
            {result && (
              <span className="rounded-full bg-white px-3 py-1.5">
                <ResultLabel result={result} />
              </span>
            )}
            {postedBy && <span className="font-medium">Posted by {postedBy}</span>}
          </div>
        )}
      </div>
      <div aria-hidden="true" className="flex h-14 border-t border-dashed border-ink/50">
        {TABS.map((tab) => (
          <span
            key={tab}
            className={`tab flex flex-1 items-center justify-center text-[0.7rem] font-bold ${tab === torn || tab === torn + 3 ? "invisible" : paper} ${tab > 0 ? "border-l border-dashed border-ink/50" : ""}`}
          >
            Apply
          </span>
        ))}
      </div>
    </div>
  );
}
