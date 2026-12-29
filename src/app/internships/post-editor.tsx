"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { CheckSummary } from "@/components/check-result";
import { Flyer } from "@/components/flyer";
import { FilePicker, type Source } from "@/components/file-picker";
import { formatDate } from "@/lib/dates";
import type { Result } from "@/lib/detector/labels";
import { fieldsFromText, fillEmpty } from "@/lib/posts/from-screenshot";
import { EMPTY_POST, FIELDS, MODES, type PostForm } from "@/lib/posts/schema";
import type { SubmitOutcome } from "@/lib/posts/submit";
import { checkAndPost } from "./actions";

type Checked = Extract<SubmitOutcome, { kind: "checked" }>;
type Errors = Partial<Record<keyof PostForm, string[]>>;

const WHAT_NEXT: Record<Result, string> = {
  SCAM: "This post was blocked, so nobody else can see it. Don't apply, pay or share any codes.",
  MIGHT_BE_SCAM: "This isn't on the board. If something is wrong or missing, correct it below and check again.",
  CANT_SAY: "This isn't on the board yet. Add the missing details below and check again.",
  GOOD_TO_GO: "Your post is on the board.",
};

function whatNext({ status, hiddenForGood, check }: Checked): string {
  if (hiddenForGood) return "Students reported this post in two separate rounds, so it can't go back on the board.";
  if (status === "hidden") return "This post is still hidden after student reports. Correct what was wrong below, then check again.";
  return WHAT_NEXT[check.result];
}

const NAMES: Record<keyof PostForm, string> = {
  company: "company", role: "role", description: "description", field: "field", mode: "mode", location: "location", pay: "pay", stipend: "stipend",
  deadline: "deadline", contact: "contact", applicationLink: "application link", chargesFee: "charges", feeAmount: "amount", feeReason: "reason",
};

export function PostEditor({ today, saved }: { today: string; saved?: { id: string; form: PostForm } }) {
  const [form, setForm] = useState<PostForm>(saved?.form ?? EMPTY_POST);
  const [postId, setPostId] = useState(saved?.id);
  const [errors, setErrors] = useState<Errors>({});
  const [message, setMessage] = useState<string>();
  const [checked, setChecked] = useState<Checked>();
  const [filled, setFilled] = useState<string>();
  const [pending, startCheck] = useTransition();
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const formElement = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (checked) resultHeading.current?.focus();
  }, [checked]);
  useEffect(() => {
    if (Object.keys(errors).length > 0) formElement.current?.querySelector<HTMLElement>("[aria-invalid=true], [data-invalid=true]")?.focus();
  }, [errors]);

  const set = (key: keyof PostForm, value: string) => setForm((current) => ({ ...current, [key]: value }));

  function submit(event: React.FormEvent) {
    event.preventDefault();
    startCheck(async () => {
      setMessage(undefined);
      try {
        const outcome = await checkAndPost(form, postId);
        setErrors(outcome.kind === "invalid" ? outcome.errors : {});
        if (outcome.kind === "checked") {
          setPostId(outcome.postId);
          setChecked(outcome);
        } else {
          setChecked(undefined);
          if (outcome.kind === "failed") {
            if (outcome.postId) setPostId(outcome.postId);
            setMessage(outcome.message);
          }
        }
      } catch {
        setMessage("We couldn't reach the server. Check your connection and try again. Your text is still here.");
      }
    });
  }

  function fillFrom(text: string, source: Source) {
    const next = fillEmpty(form, fieldsFromText(text));
    setForm(next.form);
    const cut = next.filled.includes("description") && text.length > 5000 ? " Only the first 5,000 characters fit in the description. If the rest mentions a fee or documents, add that part." : "";
    setFilled(next.filled.length > 0 ? `Filled in from ${source.name}: ${next.filled.map((key) => NAMES[key]).join(", ")}. Please check them.${cut}${source.note ? ` ${source.note}` : ""}` : `We didn't find anything in ${source.name} for your empty fields.`);
  }

  const live = checked?.status === "live";
  const summary = checked && (
    <CheckSummary check={checked.check} headingRef={resultHeading}>
      <p className="mt-3 font-medium">{whatNext(checked)}</p>
      {live && (
        <div className="mt-4 flex flex-wrap gap-3">
          <Link href={`/internships/${checked.postId}`} className="button">
            View your post
          </Link>
          <Link href="/internships" className="button-quiet">
            Go to the board
          </Link>
        </div>
      )}
      {!live && (
        <p className="mt-3">
          It&apos;s saved in{" "}
          <Link href="/my-posts" className="font-semibold underline">
            My posts
          </Link>
          .
        </p>
      )}
    </CheckSummary>
  );
  if (live) return <div className="mt-8 max-w-2xl">{summary}</div>;

  const props = (name: keyof PostForm, hint?: boolean) => ({
    id: name,
    name,
    value: form[name],
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => set(name, event.target.value),
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": [hint && `${name}-hint`, errors[name] && `${name}-error`].filter(Boolean).join(" ") || undefined,
    className: "field",
  });

  return (
    <div className="mt-8 grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0 space-y-8">
      {summary}
      <div className="panel">
        <FilePicker label="Fill the form from a screenshot or PDF" busy={pending} onText={fillFrom} />
        <p role="status" className="mt-3 break-words text-sm font-medium empty:hidden">
          {filled}
        </p>
      </div>

      <form ref={formElement} onSubmit={submit} noValidate className="space-y-5">
        <Field name="company" label="Company" errors={errors}>
          <input {...props("company")} maxLength={120} />
        </Field>
        <Field name="role" label="Role" errors={errors}>
          <input {...props("role")} maxLength={120} />
        </Field>
        <Field name="description" label="Description" hint="The work, the team, and how students are selected. Paste the original text if you have it." errors={errors}>
          <textarea {...props("description", true)} rows={8} maxLength={5000} />
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field name="field" label="Field" errors={errors}>
            <select {...props("field")}>
              <option value="">Choose one</option>
              {FIELDS.map((field) => (
                <option key={field}>{field}</option>
              ))}
            </select>
          </Field>
          <Field name="mode" label="Mode" errors={errors}>
            <select {...props("mode")}>
              <option value="">Choose one</option>
              {Object.entries(MODES).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <Field name="location" label="Location" errors={errors}>
            <input {...props("location")} maxLength={120} />
          </Field>
          <Field name="deadline" label="Deadline (optional)" errors={errors}>
            <input {...props("deadline")} type="date" min={today} />
          </Field>
        </div>

        <Choices legend="Is it paid?" name="pay" value={form.pay} options={{ paid: "Paid", unpaid: "Unpaid" }} errors={errors} onChange={set} />
        {form.pay === "paid" && (
          <Field name="stipend" label="Stipend" hint="For example, ₹10,000/month" errors={errors}>
            <input {...props("stipend", true)} maxLength={80} />
          </Field>
        )}

        <Field name="applicationLink" label="Application link" hint="Add this or the company's official email." errors={errors}>
          <input {...props("applicationLink", true)} type="url" inputMode="url" autoCapitalize="none" maxLength={500} />
        </Field>
        <Field name="contact" label="Official contact" hint="A company email or phone number" errors={errors}>
          <input {...props("contact", true)} autoCapitalize="none" maxLength={200} />
        </Field>

        <Choices
          legend="Does this company charge anything at any stage?"
          name="chargesFee"
          value={form.chargesFee}
          options={{ no: "No", yes: "Yes", not_sure: "Not sure" }}
          errors={errors}
          onChange={set}
          required
        />
        {form.chargesFee === "yes" && (
          <div className="grid gap-5 sm:grid-cols-2">
            <Field name="feeAmount" label="How much, in rupees?" errors={errors}>
              <input {...props("feeAmount")} inputMode="decimal" maxLength={15} />
            </Field>
            <Field name="feeReason" label="What is it for?" errors={errors}>
              <input {...props("feeReason")} maxLength={200} />
            </Field>
          </div>
        )}
        {form.chargesFee === "not_sure" && <p className="rounded-xl bg-warn-soft p-4">Ask the company before you apply. A genuine internship should not ask you to pay.</p>}

        <div role="alert">{message && <p className="rounded-xl bg-danger-soft p-4 text-danger">{message}</p>}</div>
        <button className="button w-full sm:w-auto" disabled={pending}>
          {pending ? "Checking…" : checked || saved ? "Check again" : "Check and post"}
        </button>
      </form>
      </div>
      {/* Repeats what is in the form, so screen readers skip it. */}
      <div aria-hidden="true" className="felt sticky top-6 hidden px-6 pb-8 pt-9 lg:block">
        <Flyer
          role={form.role.trim() || "Your role"}
          company={form.company.trim() || "Company"}
          stipend={form.pay === "unpaid" ? "Unpaid" : form.stipend.trim() || "Stipend"}
          place={[...new Set([MODES[form.mode as keyof typeof MODES], form.location.trim()].filter(Boolean))].join(", ") || "Location"}
          field={form.field}
          deadline={form.deadline ? `Apply by ${formatDate(form.deadline)}` : "No deadline given"}
        />
        <p className="mt-5 text-center text-sm font-medium text-white">How it will look on the board</p>
      </div>
    </div>
  );
}

function ErrorText({ name, errors }: { name: keyof PostForm; errors: Errors }) {
  return errors[name] ? (
    <p id={`${name}-error`} className="mt-1.5 text-sm font-medium text-danger">
      {errors[name][0]}
    </p>
  ) : null;
}

function Field({ name, label, hint, errors, children }: { name: keyof PostForm; label: string; hint?: string; errors: Errors; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={name} className="font-bold">
        {label}
      </label>
      {hint && (
        <p id={`${name}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      )}
      {children}
      <ErrorText name={name} errors={errors} />
    </div>
  );
}

function Choices({ legend, name, value, options, errors, onChange, required }: {
  legend: string;
  name: keyof PostForm;
  value: string;
  options: Record<string, string>;
  errors: Errors;
  onChange: (name: keyof PostForm, value: string) => void;
  required?: boolean;
}) {
  return (
    <fieldset aria-describedby={errors[name] ? `${name}-error` : undefined}>
      <legend className="font-bold">
        {legend}
        {required && <span className="font-normal text-muted"> (required)</span>}
      </legend>
      <div className="mt-2 flex flex-wrap gap-2.5">
        {Object.entries(options).map(([option, label]) => (
          <label key={option} className="flex min-h-12 cursor-pointer items-center gap-2.5 rounded-full border-2 border-[#8390b3] bg-card px-5 font-semibold hover:border-brand has-checked:border-brand has-checked:bg-brand-soft">
            <input
              type="radio"
              name={name}
              value={option}
              checked={value === option}
              onChange={() => onChange(name, option)}
              data-invalid={errors[name] ? true : undefined}
              className="size-5 accent-brand"
            />
            {label}
          </label>
        ))}
      </div>
      <ErrorText name={name} errors={errors} />
    </fieldset>
  );
}
