"use server";

import { revalidatePath } from "next/cache";
import type { PostForm } from "@/lib/posts/schema";
import { type SubmitOutcome, submitPost } from "@/lib/posts/submit";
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
