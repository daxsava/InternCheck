import type { SupabaseClient } from "@supabase/supabase-js";
import { hasAllowedDomain, parseDomains } from "./auth-rules";
import { type CheckResult, type PostInput, checkPost } from "./detector/decide";
import { type CampusMatch, identifiersIn } from "./detector/rules";
import type { Identifier } from "./detector/identifiers";
import { lookUpLinks } from "./link-lookup";
import { addStudentReports } from "./posts/reports";
import type { Database, Json } from "./supabase/types";

type Admin = SupabaseClient<Database>;
export type PostStatus = Database["public"]["Enums"]["post_status"];

/** College addresses belong to students and staff, so they are never listed, reported or flagged. */
export function notCollegeEmail({ type, value }: Identifier): boolean {
  return type !== "email" || !hasAllowedDomain(value, parseDomains(process.env.ALLOWED_EMAIL_DOMAINS));
}

/** What students have reported about these identifiers, and what the bot saw in other blocked posts. */
export async function findCampusMatches(admin: Admin, identifiers: Identifier[], excludePost?: string): Promise<CampusMatch[]> {
  if (identifiers.length === 0) return [];
  const { data, error } = await admin.rpc("match_identifiers", { p_identifiers: identifiers as unknown as Json, p_exclude_internship: excludePost });
  if (error) throw new Error(`Could not look up campus reports: ${error.message}`);
  return data.map((row) => ({ type: row.type, value: row.value, students: row.students, inBlockedPost: row.in_blocked_post }));
}

export interface PostCheck {
  check: CheckResult;
  status: PostStatus;
  /** Hidden twice by student reports, so it can never go back on the board. */
  hiddenForGood: boolean;
}

/**
 * Checks the saved version of a post and moves it to the matching status. This is the only way a
 * post goes live. It reads the text from the database, never from the browser. While a post is hidden and
 * unchanged, the student reports are part of the result.
 */
export async function runPostCheck(admin: Admin, postId: string): Promise<PostCheck> {
  const { data: post, error } = await admin.from("internships").select("*").eq("id", postId).single();
  if (error) throw new Error(`Could not load the post: ${error.message}`);

  const input: PostInput = {
    company: post.company,
    role: post.role,
    description: post.description,
    stipend: post.stipend,
    contact: post.contact,
    applicationLink: post.application_link,
    chargesFee: post.charges_fee,
    feeReason: post.fee_reason ?? "",
  };
  const identifiers = identifiersIn({ texts: [input.role, input.description, input.feeReason ?? ""], post: input }).filter(notCollegeEmail);
  const urls = identifiers.filter(({ type }) => type === "url").map(({ value }) => value);
  const [matches, links] = await Promise.all([findCampusMatches(admin, identifiers, postId), lookUpLinks(urls)]);
  let check = checkPost(input, matches, links);
  if (post.status === "hidden" && post.revision === post.hidden_revision) {
    const { data: reports, error: reportsError } = await admin.from("post_reports").select("type, amount, upi_id").eq("internship_id", postId).eq("round", post.times_hidden - 1);
    if (reportsError) throw new Error(`Could not load the reports: ${reportsError.message}`);
    check = addStudentReports(check, reports);
  }

  const { data: status, error: saveError } = await admin.rpc("apply_check", {
    p_internship_id: postId,
    p_revision: post.revision,
    p_result: check.result,
    // The database accepts null here, but the generated type does not say so.
    p_risk_score: check.riskScore as number,
    p_reasons: check.reasons as unknown as Json,
    p_missing: check.missing,
    p_model_version: check.modelVersion,
    p_identifiers: identifiers as unknown as Json,
  });
  if (saveError) throw new Error(`Could not save the check: ${saveError.message}`);
  return { check, status, hiddenForGood: status === "hidden" && post.times_hidden >= 2 };
}
