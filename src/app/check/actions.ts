"use server";

import { type ConversationOutcome, type ReportOutcome, checkConversation, reportIdentifiers } from "@/lib/check-conversation";
import { getStudent } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const SIGNED_OUT = "You've been signed out. Sign in from another tab, then try again here.";
const OUR_FAULT = "Something went wrong on our side. Your text is still here, so please try again.";

/** Logs the kind of problem only. What the student pasted must never reach the logs. */
function logProblem(where: string, problem: unknown) {
  console.error(where, problem instanceof Error ? problem.message : "unknown error");
}

export async function checkMessagesAction(messages: string[]): Promise<ConversationOutcome> {
  const student = await getStudent();
  if (!student) return { kind: "failed", message: SIGNED_OUT };
  try {
    return await checkConversation(await createClient(), createAdminClient(), student.id, messages);
  } catch (problem) {
    logProblem("Conversation check failed:", problem);
    return { kind: "failed", message: OUR_FAULT };
  }
}

export async function reportIdentifiersAction(input: { identifiers: { type: string; value: string }[]; typed: string; scamType: string }): Promise<ReportOutcome> {
  const student = await getStudent();
  if (!student) return { kind: "failed", message: SIGNED_OUT };
  try {
    return await reportIdentifiers(await createClient(), createAdminClient(), student.id, input);
  } catch (problem) {
    logProblem("Identifier report failed:", problem);
    return { kind: "failed", message: "We couldn't save your report. Please try again." };
  }
}
