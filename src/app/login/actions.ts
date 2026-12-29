"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { hasAllowedDomain, parseDomains, safeNextPath, signInSchema, signUpSchema } from "@/lib/auth-rules";
import { siteUrl } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

export interface AuthState {
  message?: string;
  sentTo?: string;
  errors?: Record<string, string[] | undefined>;
  /** What was typed, so nothing is lost. Never includes the password. */
  values?: Record<string, string>;
}

function typed(form: FormData): Record<string, string> {
  return Object.fromEntries(["name", "email", "branch", "year"].map((key) => [key, String(form.get(key) ?? "")]));
}

export async function signIn(_: AuthState, form: FormData): Promise<AuthState> {
  const parsed = signInSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { errors: z.flattenError(parsed.error).fieldErrors, values: typed(form) };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    const message =
      error.code === "email_not_confirmed" ? "Confirm your email first. Check your inbox for our link."
      : error.status === 429 ? "Too many tries. Wait a few minutes, then try again."
      : error.code === "invalid_credentials" ? "That email and password don't match an account."
      : "Sign in isn't working right now. Please try again.";
    return { message, values: typed(form) };
  }
  revalidatePath("/", "layout");
  redirect(safeNextPath(form.get("next")));
}

export async function signUp(_: AuthState, form: FormData): Promise<AuthState> {
  const values = typed(form);
  const parsed = signUpSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { errors: z.flattenError(parsed.error).fieldErrors, values };

  const domains = parseDomains(process.env.ALLOWED_EMAIL_DOMAINS);
  if (domains.length === 0) return { message: "Sign up isn't open yet.", values };
  const wrongDomain: AuthState = { errors: { email: [`Use your college email, ending in @${domains.join(" or @")}.`] }, values };
  if (!hasAllowedDomain(parsed.data.email, domains)) return wrongDomain;

  const { email, password, name, branch, year } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { name, branch, year }, emailRedirectTo: `${siteUrl()}/auth/confirm` },
  });
  if (error) {
    if (error.code === "weak_password") return { errors: { password: ["Choose a stronger password."] }, values };
    if (error.status === 429) return { message: "Too many sign-ups just now. Wait a few minutes, then try again.", values };
    // The same message whether or not the account exists, so it cannot be used to look people up.
    if (error.code !== "user_already_exists") return { message: "We couldn't create your account. Please try again.", values };
  }
  return { sentTo: email };
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/");
}
