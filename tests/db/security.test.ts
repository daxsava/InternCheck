/**
 * Attacks the real local database as signed-in students, through the same public API the browser can reach.
 * Needs: npm run db:start, and .env.local.
 */
import { randomUUID } from "node:crypto";
import { type SupabaseClient, createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DEMO_POSTS } from "../../scripts/demo-posts";
import { runPostCheck } from "../../src/lib/run-check";
import type { Database } from "../../src/lib/supabase/types";

process.loadEnvFile(".env.local");
const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
if (!/^http:\/\/(?:127\.0\.0\.1|localhost):/.test(url)) throw new Error("These tests only run against a local database");
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;

type Client = SupabaseClient<Database>;
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const admin: Client = createClient<Database>(url, process.env.SUPABASE_SECRET_KEY!, options);
const anon: Client = createClient<Database>(url, key, options);

interface Student {
  id: string;
  client: Client;
}
const created: string[] = [];

async function newStudent(): Promise<Student> {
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

const content = (index: number) => {
  const post = DEMO_POSTS[index]!;
  return {
    company: post.company, role: post.role, description: post.description, stipend: post.stipend, contact: post.contact,
    application_link: post.applicationLink, charges_fee: post.chargesFee, fee_amount: post.feeAmount ?? null, fee_reason: post.feeReason ?? null,
  };
};
const GOOD = 0;
const SCAM = 6;

async function addPost(student: Student, index = GOOD): Promise<string> {
  const { data, error } = await student.client.from("internships").insert({ poster_id: student.id, ...content(index) }).select("id").single();
  if (error) throw error;
  return data.id;
}
async function livePost(student: Student): Promise<string> {
  const id = await addPost(student);
  expect((await runPostCheck(admin, id)).status).toBe("live");
  return id;
}
async function read(id: string) {
  const { data, error } = await admin.from("internships").select("*").eq("id", id).single();
  if (error) throw error;
  return data;
}
const report = (student: Student, id: string, extra: object = {}) =>
  student.client.from("post_reports").insert({ internship_id: id, reporter_id: student.id, type: "other", ...extra });

let poster: Student;
let a: Student;
let b: Student;
let c: Student;
let others: Student[];

beforeAll(async () => {
  [poster, a, b, c, ...others] = await Promise.all(Array.from({ length: 7 }, newStudent)) as [Student, Student, Student, Student, ...Student[]];
});
afterAll(async () => {
  await Promise.all(created.map((id) => admin.auth.admin.deleteUser(id)));
});

describe("publishing", () => {
  it("cannot be done by writing the status directly", async () => {
    const id = await addPost(poster, SCAM);
    for (const change of [{ status: "live" }, { is_demo: true }, { times_hidden: 0 }, { revision: 9 }, { last_check_id: null }, { money_report_count: 0 }] as const) {
      expect((await poster.client.from("internships").update(change).eq("id", id)).error?.code).toBe("42501");
    }
    expect((await poster.client.from("internships").insert({ poster_id: poster.id, ...content(SCAM), status: "live" })).error?.code).toBe("42501");
    expect((await read(id)).status).toBe("draft");
  });
  it("cannot be done by calling the server's functions", async () => {
    const id = await addPost(poster, SCAM);
    const { error } = await poster.client.rpc("apply_check", {
      p_internship_id: id, p_revision: 1, p_result: "GOOD_TO_GO", p_risk_score: 1, p_reasons: [], p_missing: [], p_model_version: "x", p_identifiers: [],
    });
    expect(error?.code).toBe("42501");
    expect((await poster.client.rpc("use_check", { p_user_id: a.id })).error?.code).toBe("42501");
    expect((await poster.client.rpc("match_identifiers", { p_identifiers: [] })).error?.code).toBe("42501");
    expect((await poster.client.rpc("set_allowed_email_domains", { p_domains: ["gmail.com"] })).error?.code).toBe("42501");
  });
  it("blocks a scam and hides it from others", async () => {
    const id = await addPost(poster, SCAM);
    expect((await runPostCheck(admin, id)).status).toBe("blocked");
    expect((await a.client.from("internships").select("id").eq("id", id)).data).toEqual([]);
    expect((await poster.client.from("internships").select("id").eq("id", id)).data).toHaveLength(1);
  });
  it("takes a live post down when its text changes, until it is checked again", async () => {
    const id = await livePost(poster);
    expect((await poster.client.from("internships").update({ description: "Pay ₹999 to join" }).eq("id", id)).error).toBeNull();
    expect((await read(id)).status).toBe("draft");
    expect((await a.client.from("internships").select("id").eq("id", id)).data).toEqual([]);
  });
  it("refuses a check of text that has since changed", async () => {
    const id = await addPost(poster);
    await poster.client.from("internships").update({ description: "New text" }).eq("id", id);
    const { error } = await admin.rpc("apply_check", {
      p_internship_id: id, p_revision: 1, p_result: "GOOD_TO_GO", p_risk_score: 1, p_reasons: [], p_missing: [], p_model_version: "x", p_identifiers: [],
    });
    expect(error?.message).toContain("post_changed_during_check");
    expect((await read(id)).status).toBe("draft");
  });
  it.each(["javascript:alert(1)", "data:text/html,x", "ftp://a.example", "https://a.example/ b"])("refuses the link %s", async (application_link) => {
    expect((await poster.client.from("internships").insert({ poster_id: poster.id, ...content(GOOD), application_link })).error?.code).toBe("23514");
  });
});

describe("other people's data", () => {
  it("cannot be changed or created in their name", async () => {
    const id = await livePost(poster);
    await a.client.from("internships").update({ company: "Hacked" }).eq("id", id);
    expect((await read(id)).company).not.toBe("Hacked");
    expect((await a.client.from("internships").insert({ poster_id: poster.id, ...content(GOOD) })).error?.code).toBe("42501");
    expect((await a.client.from("internships").delete().eq("id", id)).error?.code).toBe("42501");
    await a.client.from("profiles").update({ name: "Hacked" }).eq("id", poster.id);
    expect((await admin.from("profiles").select("name").eq("id", poster.id).single()).data?.name).toBe("Test Student");
    expect((await a.client.from("profiles").update({ is_demo: false }).eq("id", a.id)).error?.code).toBe("42501");
  });
  it("shows only the current check of a live post", async () => {
    const id = await addPost(poster, SCAM);
    await runPostCheck(admin, id);
    expect((await a.client.from("checks").select("id").eq("internship_id", id)).data).toEqual([]);
    await poster.client.from("internships").update(content(GOOD)).eq("id", id);
    expect((await runPostCheck(admin, id)).status).toBe("live");
    expect((await a.client.from("checks").select("result").eq("internship_id", id)).data).toEqual([{ result: "GOOD_TO_GO" }]);
    expect((await poster.client.from("checks").select("id").eq("internship_id", id)).data).toHaveLength(2);
  });
  it("students cannot write checks or read bot flags", async () => {
    expect((await a.client.from("checks").insert({ user_id: a.id, result: "GOOD_TO_GO", model_version: "x" })).error?.code).toBe("42501");
    expect((await a.client.from("bot_flags").select("id")).error?.code).toBe("42501");
  });
  it.each(["profiles", "internships", "checks", "post_reports", "identifier_reports", "bot_flags"] as const)("%s is closed to visitors", async (table) => {
    expect((await anon.from(table).select("*").limit(1)).error?.code).toBe("42501");
  });
});

describe("reports", () => {
  it("three different students hide a post, even at the same moment", async () => {
    const id = await livePost(poster);
    const results = await Promise.all([report(a, id), report(b, id, { type: "asked_for_money" }), report(c, id)]);
    expect(results.map((result) => result.error)).toEqual([null, null, null]);
    expect(await read(id)).toMatchObject({ status: "hidden", times_hidden: 1 });
  });
  it("one student reporting repeatedly does not", async () => {
    const id = await livePost(poster);
    expect((await report(a, id)).error).toBeNull();
    for (let i = 0; i < 3; i++) expect((await report(a, id)).error?.code).toBe("23505");
    expect((await a.client.from("post_reports").insert({ internship_id: id, reporter_id: b.id, type: "other" })).error?.code).toBe("42501");
    expect((await read(id)).status).toBe("live");
  });
  it("a poster cannot report their own post", async () => {
    const id = await livePost(poster);
    expect((await report(poster, id)).error?.message).toContain("cannot_report_own_post");
  });
  it("one money report is counted, keeps the post live and saves the UPI ID", async () => {
    const id = await livePost(poster);
    await report(a, id);
    expect(await read(id)).toMatchObject({ money_report_count: 0 });
    const changed = await a.client.from("post_reports").update({ type: "asked_for_money", stage: "after_offer", amount: 2000, upi_id: "pay.me@okaxis" }).eq("internship_id", id);
    expect(changed.error).toBeNull();
    expect(await read(id)).toMatchObject({ status: "live", money_report_count: 1 });
    expect((await a.client.from("identifier_reports").select("type, value")).data).toContainEqual({ type: "upi", value: "pay.me@okaxis" });
    expect((await b.client.from("post_reports").select("id").eq("internship_id", id)).data).toEqual([]);
  });
  it("a second round of three reports hides a post for good", async () => {
    const id = await livePost(poster);
    await Promise.all([a, b, c].map((student) => report(student, id)));
    expect((await runPostCheck(admin, id)).status).toBe("live");
    await a.client.from("post_reports").update({ type: "asked_for_money" }).eq("internship_id", id);
    expect((await read(id)).status).toBe("live");
    for (const student of others.slice(0, 2)) await report(student, id);
    expect((await read(id)).status).toBe("live");
    await report(others[2] ?? (others[2] = await newStudent()), id);
    expect(await read(id)).toMatchObject({ status: "hidden", times_hidden: 2 });
    expect((await runPostCheck(admin, id)).status).toBe("hidden");
  });
  it("only accepts tidy identifiers", async () => {
    const add = (type: "upi" | "phone" | "url", value: string) => a.client.from("identifier_reports").insert({ type, value, reporter_id: a.id });
    for (const [type, value] of [["upi", "Name@OKAXIS"], ["upi", "a@b.com"], ["phone", "+919876543210"], ["url", "https://x.example"]] as const) {
      expect((await add(type, value)).error?.code).toBe("23514");
    }
    expect((await add("phone", "9876543210")).error).toBeNull();
  });
});

describe("accounts and limits", () => {
  it("marks demo profiles", async () => {
    expect((await admin.from("profiles").select("is_demo").eq("id", a.id).single()).data?.is_demo).toBe(true);
  });
  it("refuses other email domains even when the website is skipped", async () => {
    const { error, data } = await anon.auth.signUp({ email: `x-${randomUUID()}@gmail.com`, password: randomUUID() });
    expect(error).not.toBeNull();
    expect(data.user).toBeNull();
  });
  it("students cannot mark themselves as demo accounts", async () => {
    const email = `x-${randomUUID()}@gmail.com`;
    const { error } = await anon.auth.signUp({ email, password: randomUUID(), options: { data: { is_demo: true } } });
    expect(error).not.toBeNull();
  });
  it("allows 20 checks an hour, even when sent together", async () => {
    const results = await Promise.all(Array.from({ length: 25 }, () => admin.rpc("use_check", { p_user_id: a.id })));
    expect(results.filter((result) => result.data === true)).toHaveLength(20);
    expect((await admin.rpc("use_check", { p_user_id: b.id })).data).toBe(true);
  });
  it("counts identifier reports by student and keeps bot flags apart", async () => {
    const { data } = await admin.rpc("match_identifiers", { p_identifiers: [{ type: "upi", value: "quickhire.demo@examplebank" }, { type: "upi", value: "nobody@okaxis" }] });
    expect(data).toContainEqual({ type: "upi", value: "quickhire.demo@examplebank", students: 4, in_blocked_post: true });
    expect(data).toContainEqual({ type: "upi", value: "nobody@okaxis", students: 0, in_blocked_post: false });
  });
});
