/** The posting flow against the real local database, with the real detector. */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DEMO_POSTS } from "../../scripts/demo-posts";
import { EMPTY_POST, type PostForm } from "../../src/lib/posts/schema";
import { LIMIT_MESSAGE, submitPost } from "../../src/lib/posts/submit";
import { type Student, admin, newStudent, removeStudents } from "./helpers";

const formFor = (company: string): PostForm => {
  const post = DEMO_POSTS.find((item) => item.company === company)!;
  return {
    ...EMPTY_POST, company: post.company, role: post.role, description: post.description, contact: post.contact, applicationLink: post.applicationLink,
    pay: "paid", stipend: post.stipend, chargesFee: post.chargesFee, feeAmount: String(post.feeAmount ?? ""), feeReason: post.feeReason ?? "",
  };
};
const genuine = formFor("GreenVolt Analytics");
const fake = formFor("QuickHire Global");

let poster: Student;
let other: Student;
beforeAll(async () => {
  [poster, other] = await Promise.all([newStudent(), newStudent()]);
});
afterAll(removeStudents);

const submit = (student: Student, form: unknown, id?: string) => submitPost(student.client, admin, student.id, form, id);
async function posted(student: Student, form: unknown, id?: string) {
  const outcome = await submit(student, form, id);
  if (outcome.kind !== "checked") throw new Error(JSON.stringify(outcome));
  return outcome;
}
const seenBy = async (student: Student, id: string) => (await student.client.from("internships").select("id").eq("id", id).eq("status", "live")).data!.length === 1;

describe("posting", () => {
  it("puts a genuine post on the board and blocks a fake one", async () => {
    const good = await posted(poster, genuine);
    expect(good).toMatchObject({ status: "live", check: { result: "GOOD_TO_GO", reasons: [] } });
    expect(await seenBy(other, good.postId)).toBe(true);

    const bad = await posted(poster, fake);
    expect(bad).toMatchObject({ status: "blocked", check: { result: "SCAM" } });
    expect(bad.check.reasons.length).toBeGreaterThan(0);
    expect(await seenBy(other, bad.postId)).toBe(false);
  });
  it("lists what is missing, then posts the same draft once it is complete", async () => {
    const first = await posted(poster, { ...genuine, company: "", pay: "" });
    expect(first).toMatchObject({ status: "needs_info", check: { result: "CANT_SAY" } });
    expect(first.check.missing).toHaveLength(2);
    expect(await seenBy(other, first.postId)).toBe(false);
    expect(await posted(poster, genuine, first.postId)).toMatchObject({ status: "live", postId: first.postId });
  });
  it("holds a post when the company charges, but not when the student isn't sure", async () => {
    const charged = await posted(poster, { ...genuine, chargesFee: "yes", feeAmount: "1500", feeReason: "training kit" });
    expect(charged).toMatchObject({ status: "needs_info", check: { result: "MIGHT_BE_SCAM" } });
    expect(await posted(poster, { ...genuine, chargesFee: "not_sure" })).toMatchObject({ status: "live" });
  });
  it("ignores a status or result sent by the browser", async () => {
    const outcome = await posted(poster, { ...fake, status: "live", result: "GOOD_TO_GO", is_demo: true });
    expect(outcome.status).toBe("blocked");
    expect((await admin.from("internships").select("is_demo").eq("id", outcome.postId).single()).data?.is_demo).toBe(false);
  });
  it("saves nothing when the form is invalid", async () => {
    expect(await submit(other, { ...genuine, chargesFee: "" })).toMatchObject({ kind: "invalid", errors: { chargesFee: ["Choose an answer."] } });
    expect(await submit(other, null)).toMatchObject({ kind: "invalid" });
    expect((await admin.from("internships").select("id").eq("poster_id", other.id)).data).toEqual([]);
  });
  it("cannot change someone else's post", async () => {
    const { postId } = await posted(poster, genuine);
    expect(await submit(other, { ...genuine, company: "Hacked" }, postId)).toMatchObject({ kind: "failed" });
    expect(await submit(other, genuine, "not-an-id")).toMatchObject({ kind: "failed" });
    expect((await admin.from("internships").select("company, status").eq("id", postId).single()).data).toEqual({ company: genuine.company, status: "live" });
  });
  it("stops after 20 checks in an hour", async () => {
    const student = await newStudent();
    for (let i = 0; i < 20; i++) await admin.rpc("use_check", { p_user_id: student.id });
    expect(await submit(student, genuine)).toMatchObject({ kind: "failed", message: LIMIT_MESSAGE });
    expect((await admin.from("internships").select("id").eq("poster_id", student.id)).data).toEqual([]);
  });
});
