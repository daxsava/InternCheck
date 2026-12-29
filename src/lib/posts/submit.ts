import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { CheckResult } from "../detector/decide";
import { type PostStatus, runPostCheck } from "../run-check";
import type { Database } from "../supabase/types";
import { type PostForm, postSchema } from "./schema";

type Client = SupabaseClient<Database>;

export type SubmitOutcome =
  | { kind: "invalid"; errors: Partial<Record<keyof PostForm, string[]>> }
  | { kind: "failed"; message: string; postId?: string }
  | { kind: "checked"; postId: string; status: PostStatus; hiddenForGood: boolean; check: Pick<CheckResult, "result" | "reasons" | "missing" | "riskScore"> };

export const LIMIT_MESSAGE = "You've used your 20 checks for this hour. Your text is still here, so try again later.";

/**
 * Saves a post as the student, then checks the saved text as the server. The student's own client does
 * the saving, so the database's access rules decide whose post it is.
 */
export async function submitPost(student: Client, admin: Client, studentId: string, form: unknown, postId?: string): Promise<SubmitOutcome> {
  const parsed = postSchema.safeParse(form);
  if (!parsed.success) return { kind: "invalid", errors: z.flattenError(parsed.error).fieldErrors };
  if (postId !== undefined && !z.uuid().safeParse(postId).success) return { kind: "failed", message: "We couldn't find that post." };

  const { data: allowed, error: limitError } = await admin.rpc("use_check", { p_user_id: studentId });
  if (limitError) throw new Error(`Could not count the check: ${limitError.message}`);
  if (!allowed) return { kind: "failed", message: LIMIT_MESSAGE, postId };

  const table = student.from("internships");
  const { data: saved, error } = postId
    ? await table.update(parsed.data).eq("id", postId).eq("poster_id", studentId).select("id").maybeSingle()
    : await table.insert({ ...parsed.data, poster_id: studentId }).select("id").single();
  if (error) throw new Error(`Could not save the post: ${error.message}`);
  if (!saved) return { kind: "failed", message: "We couldn't find that post." };

  try {
    const { check, status, hiddenForGood } = await runPostCheck(admin, saved.id);
    const { result, reasons, missing, riskScore } = check;
    return { kind: "checked", postId: saved.id, status, hiddenForGood, check: { result, reasons, missing, riskScore } };
  } catch (problem) {
    console.error("Post check failed", saved.id, problem);
    return { kind: "failed", message: "Your post is saved, but the check didn't finish. Please try again.", postId: saved.id };
  }
}
