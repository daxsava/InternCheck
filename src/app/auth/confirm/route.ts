import type { EmailOtpType } from "@supabase/supabase-js";
import { type NextRequest, NextResponse } from "next/server";
import { siteUrl } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

const TYPES: EmailOtpType[] = ["signup", "email", "recovery", "email_change"];

/** Opens from the confirmation email. */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const code = params.get("code");
  const tokenHash = params.get("token_hash");
  const type = TYPES.find((known) => known === params.get("type"));

  const supabase = await createClient();
  let confirmed = false;
  if (code) confirmed = !(await supabase.auth.exchangeCodeForSession(code)).error;
  else if (tokenHash && type) confirmed = !(await supabase.auth.verifyOtp({ token_hash: tokenHash, type })).error;

  return NextResponse.redirect(`${siteUrl()}${confirmed ? "/internships" : "/login?problem=link"}`);
}
