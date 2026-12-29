"use server";

import { revalidatePath } from "next/cache";
import { type ReportForm, type ReportOutcome, reportPost } from "@/lib/posts/reports";
import type { PostForm } from "@/lib/posts/schema";
import { type SubmitOutcome, submitPost } from "@/lib/posts/submit";
import { runPostCheck } from "@/lib/run-check";
import { getStudent } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export async function checkAndPost(form: PostForm, postId?: string): Promise<SubmitOutcome> {
  const student = await getStudent();
  if (!student) return { kind: "failed", message: "You've been signed out. Sign in from another tab, then try again here.", postId };
  try {
    const outcome = await submitPost(await createClient(), createAdminClient(), student.id, form, postId);
    revalidatePath("/internships");
    return outcome;
  } catch (problem) {
    console.error("Could not submit a post", problem instanceof Error ? problem.message : problem);
    return { kind: "failed", message: "Something went wrong on our side. Your text is still here, so please try again.", postId };
  }
}

export async function reportPostAction(postId: string, form: ReportForm): Promise<ReportOutcome> {
  const student = await getStudent();
  if (!student) return { kind: "failed", message: "You've been signed out. Sign in from another tab, then try again here." };
  try {
    const admin = createAdminClient();
    return await reportPost(await createClient(), admin, student.id, postId, form, (id) => runPostCheck(admin, id));
  } catch (problem) {
    console.error("Could not report a post", problem instanceof Error ? problem.message : problem);
    return { kind: "failed", message: "We couldn't save your report. Please try again." };
  }
}
