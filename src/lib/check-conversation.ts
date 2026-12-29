import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { type CheckResult, checkMessages } from "./detector/decide";
import { type Identifier, findIdentifiers, normaliseUrl, reportableIdentifiers } from "./detector/identifiers";
import type { LinkReport } from "./detector/links";
import { describeLinks, identifiersIn } from "./detector/rules";
import { lookUpLinks } from "./link-lookup";
import { findCampusMatches, notCollegeEmail } from "./run-check";
import type { Database } from "./supabase/types";

type Client = SupabaseClient<Database>;

export const MAX_MESSAGES = 15;
/** Long enough for an offer letter of several pages. */
export const MAX_MESSAGE_LENGTH = 20_000;
const MAX_TOTAL = 40_000;
const MAX_IDENTIFIERS = 30;

const conversationSchema = z
  .array(z.string().trim().min(1, "Paste a message first.").max(MAX_MESSAGE_LENGTH, `Use ${MAX_MESSAGE_LENGTH} characters or fewer in each message.`))
  .min(1, "Paste a message first.")
  .max(MAX_MESSAGES, `A conversation can have up to ${MAX_MESSAGES} messages. Clear it to start again.`)
  .refine((messages) => messages.join("").length <= MAX_TOTAL, "This conversation is too long to check. Clear it and paste the most important messages.");

export interface FoundIdentifier extends Identifier {
  students: number;
  inBlockedPost: boolean;
  reportedByYou: boolean;
}

export type ConversationOutcome =
  | { kind: "failed"; message: string }
  | { kind: "checked"; check: Pick<CheckResult, "result" | "reasons" | "missing" | "riskScore">; identifiers: FoundIdentifier[]; links: LinkReport[] };

/** Adds campus reports to identifiers, and whether this student has reported each one. */
async function describeIdentifiers(student: Client, admin: Client, identifiers: Identifier[]): Promise<FoundIdentifier[]> {
  if (identifiers.length === 0) return [];
  const [matches, own] = await Promise.all([findCampusMatches(admin, identifiers), student.from("identifier_reports").select("type, value")]);
  if (own.error) throw new Error("Could not load the student's reports");
  return matches.map((match) => ({ ...match, reportedByYou: own.data.some((report) => report.type === match.type && report.value === match.value) }));
}

/**
 * Checks a whole conversation, oldest message first. The text is used here and then forgotten: only the
 * result, the score and the names of the rules are saved. Errors never carry the text either.
 */
export async function checkConversation(student: Client, admin: Client, studentId: string, input: unknown): Promise<ConversationOutcome> {
  const parsed = conversationSchema.safeParse(input);
  if (!parsed.success) return { kind: "failed", message: parsed.error.issues[0]?.message ?? "Paste a message first." };

  const { data: allowed, error: limitError } = await admin.rpc("use_check", { p_user_id: studentId });
  if (limitError) throw new Error("Could not count the check");
  if (!allowed) return { kind: "failed", message: "You've used your 20 checks for this hour. Your text is still here, so try again later." };

  const found = identifiersIn({ texts: parsed.data }).filter((item) => item.value.length >= 3 && item.value.length <= 500 && notCollegeEmail(item)).slice(0, MAX_IDENTIFIERS);
  const urls = found.filter(({ type }) => type === "url").map(({ value }) => value);
  const [identifiers, lookups] = await Promise.all([describeIdentifiers(student, admin, found), lookUpLinks(urls)]);
  const { result, reasons, missing, riskScore, modelVersion } = checkMessages(parsed.data, identifiers, lookups);

  const { error } = await admin.from("checks").insert({
    user_id: studentId,
    result,
    risk_score: riskScore,
    reasons: [...new Set(reasons.map(({ id }) => id))],
    model_version: modelVersion,
  });
  if (error) throw new Error("Could not save the result");
  return { kind: "checked", check: { result, reasons, missing, riskScore }, identifiers, links: describeLinks({ texts: parsed.data, links: lookups }).slice(0, MAX_IDENTIFIERS) };
}

/** True when the value is exactly what our own scanner would have found. */
function isNormalised({ type, value }: Identifier): boolean {
  if (type === "url") return normaliseUrl(value) === value;
  return reportableIdentifiers(findIdentifiers(value)).some((found) => found.type === type && found.value === value);
}

const reportSchema = z.object({
  identifiers: z
    .array(z.object({ type: z.enum(["upi", "phone", "email", "url"]), value: z.string().min(3).max(500) }).refine(isNormalised))
    .max(MAX_IDENTIFIERS),
  /** Sender details the student typed, for messages that contain none. */
  typed: z.string().trim().max(500).default(""),
  scamType: z.enum(["fake_internship", "payment_request", "otp_or_bank_details", "phishing_link", "other"]),
});

export type ReportOutcome = { kind: "failed"; message: string } | { kind: "reported"; identifiers: FoundIdentifier[] };

/** Reports identifiers as the student. Reporting the same one twice still counts once. */
export async function reportIdentifiers(student: Client, admin: Client, studentId: string, input: unknown): Promise<ReportOutcome> {
  const parsed = reportSchema.safeParse(input);
  if (!parsed.success) return { kind: "failed", message: "Choose at least one item and what kind of scam it is." };
  const { typed, scamType } = parsed.data;
  const added = reportableIdentifiers(findIdentifiers(typed));
  if (typed && added.length === 0) return { kind: "failed", message: "That doesn't look like an email address, phone number, UPI ID or link. Check it and try again." };
  const all = [...parsed.data.identifiers, ...added];
  const identifiers = all.filter((item, i) => notCollegeEmail(item) && all.findIndex((other) => other.type === item.type && other.value === item.value) === i).slice(0, MAX_IDENTIFIERS);
  if (all.length > 0 && identifiers.length === 0) return { kind: "failed", message: "College email addresses can't be reported here." };
  if (identifiers.length === 0) return { kind: "failed", message: "Tick an item or add the sender's details first." };
  const { error } = await student
    .from("identifier_reports")
    .upsert(identifiers.map(({ type, value }) => ({ type, value, reporter_id: studentId, scam_type: scamType })), { onConflict: "type,value,reporter_id", ignoreDuplicates: true });
  if (error) throw new Error(`Could not save the report (${error.code})`);
  return { kind: "reported", identifiers: await describeIdentifiers(student, admin, identifiers) };
}
