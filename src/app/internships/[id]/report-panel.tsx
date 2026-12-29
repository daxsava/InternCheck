"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { REPORT_TYPES, type ReportForm, type ReportType, STAGES } from "@/lib/posts/reports";
import { reportPostAction } from "../actions";

type Errors = Partial<Record<keyof ReportForm, string[]>>;
const EMPTY: ReportForm = { type: "", reason: "", stage: "", amount: "", upiId: "" };

/** `reported` is the student's own earlier report, which can only be changed to a money request. */
export function ReportPanel({ postId, reported }: { postId: string; reported: ReportType | null }) {
  const [form, setForm] = useState<ReportForm>(EMPTY);
  const [open, setOpen] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [message, setMessage] = useState<string>();
  const [done, setDone] = useState<{ hidden: boolean }>();
  const [pending, start] = useTransition();
  const heading = useRef<HTMLHeadingElement>(null);
  const formElement = useRef<HTMLFormElement>(null);
  const router = useRouter();

  useEffect(() => {
    if (open || done) heading.current?.focus();
  }, [open, done]);
  useEffect(() => {
    if (Object.keys(errors).length > 0) formElement.current?.querySelector<HTMLElement>("[data-invalid=true]")?.focus();
  }, [errors]);

  const set = (key: keyof ReportForm, value: string) => setForm((current) => ({ ...current, [key]: value }));
  function openWith(type: ReportType | "") {
    setForm((current) => ({ ...current, type }));
    setOpen(true);
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    start(async () => {
      setMessage(undefined);
      try {
        const outcome = await reportPostAction(postId, form);
        setErrors(outcome.kind === "invalid" ? outcome.errors : {});
        if (outcome.kind === "failed") setMessage(outcome.message);
        if (outcome.kind === "reported") {
          setDone({ hidden: outcome.hidden });
          setOpen(false);
          // A hidden post is gone for this student, so refreshing would replace the thank-you with "not found".
          if (!outcome.hidden) router.refresh();
        }
      } catch {
        setMessage("We couldn't reach the server. Check your connection and try again.");
      }
    });
  }

  if (done) {
    return (
      <section role="status" className="rounded-lg bg-brand-soft p-5">
        <h2 ref={heading} tabIndex={-1} className="text-lg font-semibold">
          Thanks for reporting this
        </h2>
        <p className="mt-1">{done.hidden ? "Three students have now reported this post, so it's off the board." : "If three students report this post, it comes off the board."}</p>
        <p className="mt-1">
          If you paid or shared any details, get help now: call <a href="tel:1930" className="font-semibold text-brand underline">1930</a> and contact your bank.
        </p>
      </section>
    );
  }

  const alreadyMoney = reported === "asked_for_money";
  if (!open) {
    return (
      <section className="space-y-3">
        <div className="rounded-lg bg-warn-soft p-4 font-medium">
          {alreadyMoney ? (
            "You reported that they asked you for money. Don't pay."
          ) : (
            <>
              Asked to pay later?{" "}
              <button type="button" onClick={() => openWith("asked_for_money")} className="cursor-pointer py-1 text-left font-semibold underline">
                Stop and report it here.
              </button>
            </>
          )}
        </div>
        {reported === null ? (
          <button type="button" onClick={() => openWith("")} className="button-quiet">
            Report this post
          </button>
        ) : (
          !alreadyMoney && <p className="text-sm text-muted">You reported this post.</p>
        )}
      </section>
    );
  }

  const field = (name: keyof ReportForm) => ({
    id: `report-${name}`,
    value: form[name],
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => set(name, event.target.value),
    "aria-invalid": errors[name] ? true : undefined,
    "data-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? `report-${name}-error` : undefined,
    className: "field",
  });
  const problem = (name: keyof ReportForm) =>
    errors[name] && (
      <p id={`report-${name}-error`} className="mt-1.5 text-sm font-medium text-danger">
        {errors[name][0]}
      </p>
    );

  return (
    <section aria-labelledby="report-heading" className="rounded-lg border border-line bg-card p-5">
      <h2 id="report-heading" ref={heading} tabIndex={-1} className="text-xl font-bold">
        {reported ? "Change your report" : "Report this post"}
      </h2>
      <p className="mt-1 text-muted">The student who posted this won&apos;t see who reported it.</p>
      <form ref={formElement} onSubmit={submit} noValidate className="mt-4 space-y-5">
        {!reported && (
          <fieldset aria-describedby={errors.type ? "report-type-error" : undefined}>
            <legend className="font-medium">What happened?</legend>
            {Object.entries(REPORT_TYPES).map(([value, label]) => (
              <label key={value} className="flex min-h-11 cursor-pointer items-center gap-2.5">
                <input
                  type="radio"
                  name="report-type"
                  value={value}
                  checked={form.type === value}
                  onChange={() => set("type", value)}
                  data-invalid={errors.type ? true : undefined}
                  className="size-5 shrink-0 accent-brand"
                />
                {label}
              </label>
            ))}
            {problem("type")}
          </fieldset>
        )}
        {form.type === "asked_for_money" && (
          <>
            <p className="rounded-lg bg-danger-soft p-4 font-medium text-danger">Don&apos;t pay. A genuine internship should not ask you for money.</p>
            <div>
              <label htmlFor="report-stage" className="font-medium">
                When did they ask? (optional)
              </label>
              <select {...field("stage")}>
                <option value="">Choose one</option>
                {Object.entries(STAGES).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
              {problem("stage")}
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="report-amount" className="font-medium">
                  Amount in rupees (optional)
                </label>
                <input {...field("amount")} inputMode="decimal" maxLength={15} />
                {problem("amount")}
              </div>
              <div>
                <label htmlFor="report-upiId" className="font-medium">
                  Their UPI ID (optional)
                </label>
                <input {...field("upiId")} autoCapitalize="none" autoComplete="off" maxLength={130} />
                {problem("upiId")}
              </div>
            </div>
          </>
        )}
        <div>
          <label htmlFor="report-reason" className="font-medium">
            {form.type === "other" ? "What happened?" : "Anything else? (optional)"}
          </label>
          <p className="text-sm text-muted">Don&apos;t include anyone&apos;s name, OTPs or account numbers.</p>
          <textarea {...field("reason")} rows={3} maxLength={500} />
          {problem("reason")}
        </div>
        <div role="alert">{message && <p className="rounded-lg bg-danger-soft p-4 text-danger">{message}</p>}</div>
        <div className="flex flex-wrap gap-3">
          <button className="button" disabled={pending}>
            {pending ? "Sending…" : "Send report"}
          </button>
          <button type="button" onClick={() => setOpen(false)} disabled={pending} className="button-quiet">
            Cancel
          </button>
        </div>
      </form>
    </section>
  );
}
