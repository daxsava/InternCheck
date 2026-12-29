import { type NextRequest, NextResponse } from "next/server";
import { NEXT_PAGE_COOKIE, hasAllowedDomain, parseDomains, safeNextPath } from "@/lib/auth-rules";
import { siteUrl } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

/** Google sends students back here. The database also refuses new accounts from other domains. */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const go = (path: string) => {
    const response = NextResponse.redirect(`${siteUrl()}${path}`);
    response.cookies.delete(NEXT_PAGE_COOKIE);
    return response;
  };

  const code = params.get("code");
  if (params.get("error") === "access_denied") return go("/login?problem=cancelled");
  // Supabase only says "database error" when our domain rule refuses an account, so explain the likely reason.
  if (params.has("error")) return go("/login?problem=college");
  if (!code) return go("/login?problem=google");

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return go("/login?problem=google");
  if (!hasAllowedDomain(data.user.email ?? "", parseDomains(process.env.ALLOWED_EMAIL_DOMAINS))) {
    await supabase.auth.signOut();
    return go("/login?problem=college");
  }
  return go(safeNextPath(request.cookies.get(NEXT_PAGE_COOKIE)?.value));
}
