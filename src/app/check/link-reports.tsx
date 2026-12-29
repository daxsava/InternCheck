import type { LinkReport, LinkVerdict } from "@/lib/detector/links";

const CROSS = "M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19M8.8 8.8l6.4 6.4M15.2 8.8l-6.4 6.4";
const LOOK: Record<LinkVerdict, { label: string; text: string; icon: string }> = {
  official: { label: "Company website", text: "text-good", icon: "M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19M7.8 12.4l2.9 2.9 5.6-6" },
  mismatch: { label: "Doesn't match the company", text: "text-danger", icon: CROSS },
  elsewhere: { label: "Opens a different website", text: "text-danger", icon: CROSS },
  missing: { label: "Website doesn't exist", text: "text-danger", icon: CROSS },
  caution: { label: "Be careful", text: "text-warn", icon: "M12 3 2.5 20h19zM12 9.5v5M12 17.2v.1" },
  neutral: { label: "Can't tell who runs it", text: "text-wait", icon: "M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19M9.3 9.2a2.8 2.8 0 1 1 3.9 2.6c-.8.4-1.2.9-1.2 1.9M12 17v.1" },
};

/** Shows addresses as plain text, never as something to click. */
export function LinkReports({ links }: { links: LinkReport[] }) {
  if (links.length === 0) return null;
  return (
    <section aria-labelledby="links" className="panel">
      <h2 id="links" className="subtitle">
        Where the {links.length === 1 ? "link goes" : "links go"}
      </h2>
      <ul className="mt-3 divide-y divide-line">
        {links.map(({ url, host, leadsTo, verdict, note }) => {
          const { label, text, icon } = LOOK[verdict];
          return (
            <li key={url} className="py-4 last:pb-0">
              <p className={`flex items-center gap-2 font-bold ${text}`}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-5 shrink-0">
                  <path d={icon} />
                </svg>
                {label}
              </p>
              <p className="mt-1.5 break-all text-lg font-bold">{host}</p>
              {leadsTo && (
                <p className="mt-0.5 break-all">
                  Opens <strong>{leadsTo}</strong>
                </p>
              )}
              <p className="mt-1 break-words text-muted">{note}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
