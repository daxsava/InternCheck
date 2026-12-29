import "server-only";

import { createServerClient } from "@supabase/ssr";
import type { Database } from "./types";
import { cookies } from "next/headers";
import { DATABASE_OPTIONS, supabasePublishableKey, supabaseUrl } from "../env";

/** Acts as the signed-in student, so every database access rule applies. */
export async function createClient() {
  const store = await cookies();
  return createServerClient<Database>(supabaseUrl(), supabasePublishableKey(), {
    db: DATABASE_OPTIONS,
    cookies: {
      getAll: () => store.getAll(),
      setAll(items) {
        try {
          for (const { name, value, options } of items) store.set(name, value, options);
        } catch {
          // Pages cannot set cookies. src/proxy.ts refreshes them instead.
        }
      },
    },
  });
}
