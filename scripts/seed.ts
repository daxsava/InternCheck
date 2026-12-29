/**
 * Adds the demo students, posts and reports, and syncs the allowed email domains.
 *
 *   npm run seed              add anything missing; existing demo posts are left alone
 *   npm run seed -- --reset   delete the demo posts and add them again, for a fresh demo
 */

import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { parseDomains } from "../src/lib/auth-rules";
import { runPostCheck } from "../src/lib/run-check";
import type { Database } from "../src/lib/supabase/types";
import { DEMO_POSTS } from "./demo-posts";
import { DEMO_STUDENTS, REPORTED_UPI, UPI_REPORTERS } from "./demo-students";

function setting(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set in .env.local`);
  return value;
}

const password = setting("DEMO_PASSWORD");
if (password.length < 8) throw new Error("DEMO_PASSWORD needs at least 8 characters");
const admin = createClient<Database>(setting("NEXT_PUBLIC_SUPABASE_URL"), setting("SUPABASE_SECRET_KEY"), { auth: { persistSession: false } });

type Outcome = { data: unknown; error: { message: string } | null };
/** The data, or a clear error naming the step that failed. */
function must<R extends Outcome>(what: string, result: R): Extract<R, { error: null }>["data"] {
  if (result.error) throw new Error(`${what}: ${result.error.message}`);
  return result.data as Extract<R, { error: null }>["data"];
}

/** The same post gets the same id every time, so running this again finds it. */
function fixedId(key: string): string {
  const hex = createHash("sha256").update(`interncheck-demo:${key}`).digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

async function seedStudents(): Promise<Map<string, string>> {
  const existing = new Map<string, { id: string; isDemo: boolean }>();
  for (let page = 1; ; page++) {
    const { users } = must("List accounts", await admin.auth.admin.listUsers({ page, perPage: 200 }));
    for (const user of users) if (user.email) existing.set(user.email, { id: user.id, isDemo: user.app_metadata.is_demo === true });
    if (users.length < 200) break;
  }

  const ids = new Map<string, string>();
  for (const { name, email, branch, year } of DEMO_STUDENTS) {
    const found = existing.get(email);
    if (found && !found.isDemo) throw new Error(`${email} exists but is not a demo account, so it was left alone`);
    const account = { password, email_confirm: true, user_metadata: { name, branch, year }, app_metadata: { is_demo: true } };
    const { user } = found
      ? must(`Update ${email}`, await admin.auth.admin.updateUserById(found.id, account))
      : must(`Create ${email}`, await admin.auth.admin.createUser({ email, ...account }));
    ids.set(email, user.id);
  }
  return ids;
}

async function main() {
  const domains = parseDomains(process.env.ALLOWED_EMAIL_DOMAINS);
  must("Set email domains", await admin.rpc("set_allowed_email_domains", { p_domains: domains }));
  console.log(domains.length ? `Sign-up is open to: ${domains.join(", ")}` : "Sign-up is closed (ALLOWED_EMAIL_DOMAINS is empty)");

  const ids = await seedStudents();
  const idOf = (email: string) => ids.get(email) ?? (() => { throw new Error(`No demo student ${email}`); })();
  console.log(`${ids.size} demo students ready`);

  must("Add UPI reports", await admin.from("identifier_reports").upsert(
    UPI_REPORTERS.map((email) => ({ type: "upi" as const, value: REPORTED_UPI, reporter_id: idOf(email), scam_type: "payment_request" as const, is_demo: true })),
    { onConflict: "type,value,reporter_id", ignoreDuplicates: true },
  ));

  if (process.argv.includes("--reset")) {
    must("Delete demo posts", await admin.from("internships").delete().in("id", DEMO_POSTS.map((post) => fixedId(post.company))).eq("is_demo", true));
  }

  let surprises = 0;
  for (const [i, post] of DEMO_POSTS.entries()) {
    const id = fixedId(post.company);
    const saved = must("Look up post", await admin.from("internships").select("status, last_check_id").eq("id", id).maybeSingle());
    if (saved?.last_check_id) {
      console.log(`  kept     ${post.company}: ${saved.status}`);
      continue;
    }
    if (!saved) {
      must(`Add ${post.company}`, await admin.from("internships").insert({
        id,
        poster_id: idOf(post.posterEmail),
        company: post.company,
        role: post.role,
        description: post.description,
        field: post.field,
        mode: post.mode,
        location: post.location,
        stipend: post.stipend,
        is_paid: post.stipend === "" ? null : post.stipend !== "Unpaid",
        deadline: new Date(Date.now() + (21 + i * 3) * 86_400_000).toISOString().slice(0, 10),
        contact: post.contact,
        application_link: post.applicationLink,
        charges_fee: post.chargesFee,
        fee_amount: post.feeAmount ?? null,
        fee_reason: post.feeReason ?? null,
        is_demo: true,
      }));
    }
    const { check, status } = await runPostCheck(admin, id);
    const expected = check.result === post.expected;
    if (!expected) surprises++;
    console.log(`  checked  ${post.company}: ${check.result} -> ${status}${expected ? "" : `  EXPECTED ${post.expected}: ${JSON.stringify(check.reasons)}`}`);
  }
  if (surprises > 0) console.log(`${surprises} demo posts did not get the expected result. The real result was kept.`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
