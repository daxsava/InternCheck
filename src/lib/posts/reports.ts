import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { CheckResult, Reason } from "../detector/decide";
import { findIdentifiers, normaliseUpi } from "../detector/identifiers";
import type { Database } from "../supabase/types";

type Client = SupabaseClient<Database>;

export const REPORT_TYPES = {
  asked_for_money: "They asked me for money",
  asked_for_otp: "They asked for an OTP or bank details",
  fake_company: "The company looks fake",
  wrong_details: "The details are wrong",
  other: "Something else",
} as const;
export type ReportType = keyof typeof REPORT_TYPES;

export const STAGES = {
  before_interview: "Before an interview",
  after_interview: "After an interview",
  after_offer: "After the offer letter",
  after_joining: "After joining",
} as const;

export interface ReportForm {
  type: string;
  reason: string;
  stage: string;
  amount: string;
  upiId: string;
}

const keys = <T extends object>(options: T) => Object.keys(options) as [keyof T & string, ...(keyof T & string)[]];

export const reportSchema = z
  .object({
    type: z.enum(keys(REPORT_TYPES), "Choose what happened."),
    reason: z.string().trim().max(500, "Use 500 characters or fewer."),
    stage: z.union([z.literal("").transform(() => null), z.enum(keys(STAGES))]),
    amount: z.string().trim(),
    upiId: z.string().trim().max(130),
  })
  .transform((form, context) => {
    const { type, reason } = form;
    if (type === "other" && !reason) context.addIssue({ code: "custom", path: ["reason"], message: "Tell us what happened." });
    if (type !== "asked_for_money") return { type, reason, stage: null, amount: null, upi_id: null };

    const amount = form.amount === "" ? null : Number(form.amount.replace(/[₹,\s]|rs\.?/gi, ""));
    if (amount !== null && !(amount > 0 && amount < 10_000_000)) context.addIssue({ code: "custom", path: ["amount"], message: "Enter the amount in rupees, such as 999." });
    const upi = form.upiId === "" ? null : normaliseUpi(form.upiId);
    if (upi !== null && !findIdentifiers(upi).upi.includes(upi)) context.addIssue({ code: "custom", path: ["upiId"], message: "Enter a UPI ID, such as name@bank." });
    return { type, reason, stage: form.stage, amount, upi_id: upi };
  });

export type ReportOutcome =
  | { kind: "invalid"; errors: Partial<Record<keyof ReportForm, string[]>> }
  | { kind: "failed"; message: string }
  | { kind: "reported"; hidden: boolean };

/**
 * Reports a post as the student. The database counts the reports and hides the post at the third one.
 * A student who already reported it can only change that report to a money request.
 */
export async function reportPost(student: Client, admin: Client, studentId: string, postId: string, form: unknown, recheck: (postId: string) => Promise<unknown>): Promise<ReportOutcome> {
  const parsed = reportSchema.safeParse(form);
  if (!parsed.success) return { kind: "invalid", errors: z.flattenError(parsed.error).fieldErrors };
  const gone = { kind: "failed", message: "This post isn't on the board any more." } as const;
  if (!z.uuid().safeParse(postId).success) return gone;

  const reports = student.from("post_reports");
  const { error } = await reports.insert({ internship_id: postId, reporter_id: studentId, ...parsed.data });
  if (error?.code === "23505") {
    if (parsed.data.type !== "asked_for_money") return { kind: "failed", message: "You've already reported this post. You can only change your report to \"They asked me for money\"." };
    const { error: updateError } = await student.from("post_reports").update(parsed.data).eq("internship_id", postId).eq("reporter_id", studentId);
    if (updateError) throw new Error(`Could not change the report (${updateError.code})`);
  } else if (error) {
    if (error.message.includes("cannot_report_own_post")) return { kind: "failed", message: "You can't report your own post." };
    if (error.message.includes("post_not_live") || error.code === "23503") return gone;
    throw new Error(`Could not save the report (${error.code})`);
  }

  const { data: post, error: statusError } = await admin.from("internships").select("status").eq("id", postId).single();
  if (statusError) throw new Error(`Could not read the post (${statusError.code})`);
  const hidden = post.status === "hidden";
  // The post is already hidden by now, so a failed recheck must not lose the student's report.
  if (hidden) await recheck(postId).catch((problem) => console.error("Recheck after reports failed", postId, problem instanceof Error ? problem.message : ""));
  return { kind: "reported", hidden };
}

const students = (count: number) => `${count} student${count === 1 ? "" : "s"}`;
const list = (values: string[]) => [...new Set(values)].join(", ");

/** Adds what students reported to a check. Never says who reported it, or repeats their words. */
export function addStudentReports(check: CheckResult, reports: { type: ReportType; amount: number | null; upi_id: string | null }[]): CheckResult {
  if (reports.length === 0) return check;
  const reasons: Reason[] = [];
  const add = (reason: string) => reasons.push({ id: "student_reports", severity: "warning", reason });

  const money = reports.filter(({ type }) => type === "asked_for_money");
  const asked = money.length === 0 ? "" : ` ${money.length === 1 ? "1 says they were" : `${money.length} say they were`} asked for money.`;
  add(`This post was reported by ${students(reports.length)}.${asked}`);
  const amounts = money.flatMap(({ amount }) => (amount === null ? [] : [`₹${amount.toLocaleString("en-IN")}`]));
  if (amounts.length > 0) add(`Amount asked for: ${list(amounts)}`);
  const upiIds = money.flatMap(({ upi_id }) => upi_id ?? []);
  if (upiIds.length > 0) add(`UPI ID given for payment: ${list(upiIds)}`);

  return { ...check, result: check.result === "SCAM" ? "SCAM" : "MIGHT_BE_SCAM", reasons: [...reasons, ...check.reasons] };
}
