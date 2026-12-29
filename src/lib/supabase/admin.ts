import "server-only";

import { createClient } from "@supabase/supabase-js";
import { DATABASE_OPTIONS, supabaseUrl } from "../env";
import type { Database } from "./types";

/** Bypasses every access rule. Use only on the server, after checking who is asking. */
export function createAdminClient() {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) throw new Error("SUPABASE_SECRET_KEY is not set.");
  return createClient<Database>(supabaseUrl(), key, { db: DATABASE_OPTIONS, auth: { persistSession: false, autoRefreshToken: false } });
}
