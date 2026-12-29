/** Reporting, automatic hiding and rechecking against the real local database. */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DEMO_POSTS } from "../../scripts/demo-posts";
import { reportPost } from "../../src/lib/posts/reports";
import { EMPTY_POST } from "../../src/lib/posts/schema";
import { submitPost } from "../../src/lib/posts/submit";
import { runPostCheck } from "../../src/lib/run-check";
import { type Student, admin, newStudent, removeStudents } from "./helpers";

const demo = DEMO_POSTS[1]!;
const form = {
  ...EMPTY_POST, company: demo.company, role: demo.role, description: demo.description, contact: demo.contact, applicationLink: demo.applicationLink,
  pay: "paid", stipend: demo.stipend, chargesFee: "no",
};
const EMPTY_REPORT = { type: "fake_company", reason: "", stage: "", amount: "", upiId: "" };

let poster: Student;
let students: Student[];
beforeAll(async () => {
  [poster, ...students] = (await Promise.all(Array.from({ length: 7 }, newStudent))) as [Student, ...Student[]];
});
afterAll(removeStudents);

const submit = async (change: object = {}, id?: string) => {
  const outcome = await submitPost(poster.client, admin, poster.id, { ...form, ...change }, id);
  if (outcome.kind !== "checked") throw new Error(JSON.stringify(outcome));
  return outcome;
};
const report = (student: Student, id: string, change: object = {}) => reportPost(student.client, admin, student.id, id, { ...EMPTY_REPORT, ...change }, (post) => runPostCheck(admin, post));
const read = async (id: string) => (await admin.from("internships").select("status, times_hidden, money_report_count, check:checks!internships_last_check_id_fkey(result, reasons)").eq("id", id).single()).data!;

describe("post reports", () => {
  it("a money report shows the note and leaves the post up", async () => {
    const { postId } = await submit();
    expect(await report(students[0]!, postId, { type: "asked_for_money", stage: "after_offer", amount: "2000" })).toEqual({ kind: "reported", hidden: false });
    expect(await read(postId)).toMatchObject({ status: "live", money_report_count: 1 });
  });

  it("the third student hides it, and the recheck lists the reports without naming anyone", async () => {
    const { postId } = await submit();
    await report(students[0]!, postId, { reason: "secret words" });
    await report(students[1]!, postId, { type: "asked_for_money", amount: "2000", upiId: "third.test@okaxis" });
    expect(await report(students[2]!, postId, { type: "wrong_details" })).toEqual({ kind: "reported", hidden: true });

    const post = await read(postId);
    expect(post).toMatchObject({ status: "hidden", check: { result: "MIGHT_BE_SCAM" } });
    const reasons = JSON.stringify(post.check!.reasons);
    expect(reasons).toContain("reported by 3 students");
    expect(reasons).toContain("₹2,000");
    expect(reasons).toContain("third.test@okaxis");
    expect(reasons).not.toMatch(/secret words|Test Student/);
    for (const student of students) expect(reasons).not.toContain(student.id);
    expect((await poster.client.from("post_reports").select("id").eq("internship_id", postId)).data).toEqual([]);
  });

  it("stays hidden when rechecked unchanged, returns after a real edit, then a second round is final", async () => {
    const { postId } = await submit();
    for (const student of students.slice(0, 3)) await report(student, postId);
    expect(await submit({}, postId)).toMatchObject({ status: "hidden", hiddenForGood: false, check: { result: "MIGHT_BE_SCAM" } });

    const fixed = await submit({ description: `${demo.description} The office is near the riverfront.` }, postId);
    expect(fixed).toMatchObject({ status: "live", check: { result: "GOOD_TO_GO", reasons: [] } });

    expect(await report(students[0]!, postId)).toMatchObject({ kind: "failed" });
    expect((await read(postId)).status).toBe("live");
    for (const student of students.slice(3, 6)) await report(student, postId);
    expect(await read(postId)).toMatchObject({ status: "hidden", times_hidden: 2 });
    expect(await submit({ description: `${demo.description} We have changed this again.` }, postId)).toMatchObject({ status: "hidden", hiddenForGood: true });
  });

  it("a student can change a report to a money request, and still counts once", async () => {
    const { postId } = await submit();
    const [student] = students as [Student];
    await report(student, postId);
    expect(await report(student, postId, { type: "wrong_details" })).toMatchObject({ kind: "failed", message: expect.stringContaining("already reported") });
    expect(await report(student, postId, { type: "asked_for_money", amount: "500" })).toEqual({ kind: "reported", hidden: false });
    expect(await read(postId)).toMatchObject({ status: "live", money_report_count: 1 });
    expect((await admin.from("post_reports").select("id").eq("internship_id", postId)).data).toHaveLength(1);
  });

  it("refuses own posts, missing posts and bad forms", async () => {
    const { postId } = await submit();
    expect(await report(poster, postId)).toMatchObject({ kind: "failed", message: "You can't report your own post." });
    expect(await report(students[0]!, "00000000-0000-4000-8000-000000000000")).toMatchObject({ kind: "failed" });
    expect(await report(students[0]!, "x")).toMatchObject({ kind: "failed" });
    expect(await report(students[0]!, postId, { type: "" })).toMatchObject({ kind: "invalid" });
  });
});
