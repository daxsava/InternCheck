"use client";

import { useState, useTransition } from "react";
import type { FoundIdentifier } from "@/lib/check-conversation";
import { reportIdentifiersAction } from "./actions";

const TYPE_LABEL = { upi: "UPI ID", phone: "Phone number", url: "Link" };
const SCAM_TYPES = {
  payment_request: "Asked for money",
  otp_or_bank_details: "Asked for an OTP or bank details",
  fake_internship: "Fake internship",
  phishing_link: "Suspicious link",
  other: "Something else",
};

function status({ students, inBlockedPost, reportedByYou }: FoundIdentifier): string {
  const count = students === 0 ? "No student reports" : `Reported by ${students} student${students === 1 ? "" : "s"}${reportedByYou ? ", including you" : ""}`;
  return inBlockedPost ? `${count}. Also in a post the bot blocked` : count;
}

const keyOf = ({ type, value }: FoundIdentifier) => `${type}:${value}`;

export function CampusReports({ identifiers, onReported }: { identifiers: FoundIdentifier[]; onReported: (updated: FoundIdentifier[]) => void }) {
  const [chosen, setChosen] = useState<string[]>([]);
  const [scamType, setScamType] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string }>();
  const [pending, start] = useTransition();
  const canReport = identifiers.some((item) => !item.reportedByYou);

  function report(event: React.FormEvent) {
    event.preventDefault();
    if (chosen.length === 0 || !scamType) return setMessage({ ok: false, text: chosen.length === 0 ? "Tick what you want to report." : "Choose what kind of scam it is." });
    start(async () => {
      try {
        const picked = identifiers.filter((item) => chosen.includes(keyOf(item)));
        const outcome = await reportIdentifiersAction({ identifiers: picked.map(({ type, value }) => ({ type, value })), scamType });
        if (outcome.kind === "failed") return setMessage({ ok: false, text: outcome.message });
        onReported(outcome.identifiers);
        setChosen([]);
        setMessage({ ok: true, text: "Thanks. Other students will see this when they check a message or post with it." });
      } catch {
        setMessage({ ok: false, text: "We couldn't reach the server. Check your connection and try again." });
      }
    });
  }

  return (
    <section aria-labelledby="matches" className="rounded-lg border border-line bg-card p-5">
      <h2 id="matches" className="text-lg font-semibold">
        Campus reports
      </h2>
      <form onSubmit={report} noValidate className="mt-2">
        <ul className="divide-y divide-line">
          {identifiers.map((item) => {
            const key = keyOf(item);
            const details = (
              <span className="min-w-0">
                <span className="block text-sm text-muted">{TYPE_LABEL[item.type]}</span>
                <span className="block break-all font-medium">{item.value}</span>
                <span className={`block text-sm ${item.students > 0 || item.inBlockedPost ? "font-semibold text-danger" : "text-muted"}`}>{status(item)}</span>
              </span>
            );
            return (
              <li key={key} className="py-3">
                {item.reportedByYou ? (
                  <div className="pl-8">{details}</div>
                ) : (
                  <label className="flex cursor-pointer items-start gap-3">
                    <input
                      type="checkbox"
                      checked={chosen.includes(key)}
                      onChange={(event) => setChosen(event.target.checked ? [...chosen, key] : chosen.filter((other) => other !== key))}
                      className="mt-1 size-5 shrink-0 accent-brand"
                    />
                    {details}
                  </label>
                )}
              </li>
            );
          })}
        </ul>
        {canReport && (
          <div className="mt-3">
            <label htmlFor="scam-type" className="font-medium">
              Report the ticked items as
            </label>
            <p className="text-sm text-muted">Only report what the scammer used. A real company&apos;s own link isn&apos;t the scammer&apos;s.</p>
            <select id="scam-type" value={scamType} onChange={(event) => setScamType(event.target.value)} className="field">
              <option value="">Choose one</option>
              {Object.entries(SCAM_TYPES).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <button className="button-quiet mt-3" disabled={pending}>
              {pending ? "Reporting…" : "Report"}
            </button>
          </div>
        )}
        <p role="status" className={`text-sm font-medium ${message ? "mt-3" : ""} ${message && !message.ok ? "text-danger" : ""}`}>
          {message?.text}
        </p>
      </form>
    </section>
  );
}
