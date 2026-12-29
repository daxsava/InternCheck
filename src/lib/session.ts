import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "./supabase/server";

export interface CurrentStudent {
  id: string;
  name: string;
}

/** The signed-in student, checked with Supabase, or null. */
export const getStudent = cache(async (): Promise<CurrentStudent | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  const { data: profile } = await supabase.from("profiles").select("name").eq("id", data.user.id).maybeSingle();
  return { id: data.user.id, name: profile?.name ?? "Student" };
});

/** For pages that need an account. Sends everyone else to sign in, then back to `path`. */
export async function requireStudent(path: string): Promise<CurrentStudent> {
  const student = await getStudent();
  if (!student) redirect(`/login?next=${encodeURIComponent(path)}`);
  return student;
}
