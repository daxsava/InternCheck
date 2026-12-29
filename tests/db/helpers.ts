import { randomUUID } from "node:crypto";
import { type SupabaseClient, createClient } from "@supabase/supabase-js";
import type { Database } from "../../src/lib/supabase/types";

process.loadEnvFile(".env.local");
const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
if (!/^http:\/\/(?:127\.0\.0\.1|localhost):/.test(url)) throw new Error("These tests only run against a local database");
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;

export type Client = SupabaseClient<Database>;
const options = { auth: { persistSession: false, autoRefreshToken: false } };
export const admin: Client = createClient<Database>(url, process.env.SUPABASE_SECRET_KEY!, options);
export const anon: Client = createClient<Database>(url, key, options);

export interface Student {
  id: string;
  client: Client;
}
const created: string[] = [];

export async function newStudent(): Promise<Student> {
  const email = `test-${randomUUID()}@test.example`;
  const password = randomUUID();
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, app_metadata: { is_demo: true }, user_metadata: { name: "Test Student" } });
  if (error) throw error;
  created.push(data.user.id);
  const client = createClient<Database>(url, key, options);
  const signIn = await client.auth.signInWithPassword({ email, password });
  if (signIn.error) throw signIn.error;
  return { id: data.user.id, client };
}

export async function removeStudents() {
  await Promise.all(created.map((id) => admin.auth.admin.deleteUser(id)));
}
