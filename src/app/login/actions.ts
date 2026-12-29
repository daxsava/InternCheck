"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { NEXT_PAGE_COOKIE, googleOptions, parseDomains, safeNextPath, signInSchema } from "@/lib/auth-rules";
import { siteUrl } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

export interface AuthState {
  message?: string;
  errors?: Record<string, string[] | undefined>;
  /** Kept so it doesn't have to be typed again. The password never is. */
  email?: string;
}

export async function signInWithGoogle(_: AuthState, form: FormData): Promise<AuthState> {
  const domains = parseDomains(process.env.ALLOWED_EMAIL_DOMAINS);
  if (domains.length === 0) return { message: "Student sign-in isn't open yet." };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${siteUrl()}/auth/callback`, queryParams: googleOptions(domains) },
  });
  if (error || !data.url) return { message: "Google sign-in isn't working right now. Please try again." };

  (await cookies()).set(NEXT_PAGE_COOKIE, safeNextPath(form.get("next")), {
    httpOnly: true,
    sameSite: "lax",
    secure: siteUrl().startsWith("https:"),
    path: "/auth",
    maxAge: 600,
  });
  redirect(data.url);
}

/** For the demo accounts. Students use Google. */
export async function signIn(_: AuthState, form: FormData): Promise<AuthState> {
  const email = String(form.get("email") ?? "");
  const parsed = signInSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { errors: z.flattenError(parsed.error).fieldErrors, email };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    const message =
      error.status === 429 ? "Too many tries. Wait a few minutes, then try again."
      : error.code === "invalid_credentials" ? "That email and password don't match a demo account."
      : "Sign in isn't working right now. Please try again.";
    return { message, email };
  }
  revalidatePath("/", "layout");
  redirect(safeNextPath(form.get("next")));
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/");
}
