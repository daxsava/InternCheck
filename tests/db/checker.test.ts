/** The scam checker against the real local database, with the real detector. */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { checkConversation, reportIdentifiers } from "../../src/lib/check-conversation";
import { type Student, admin, newStudent, removeStudents } from "./helpers";

const HELLO = "Hello, thank you for applying to our marketing internship. Your interview with the team lead is on Monday at 11 am.";
const OFFER = "You are selected, offer letter attached.";
const DEPOSIT = "Pay ₹2,000 refundable laptop deposit.";
const UPI = "Send it to quickpay.test@okaxis";

let me: Student;
let friend: Student;
beforeAll(async () => {
  [me, friend] = await Promise.all([newStudent(), newStudent()]);
});
afterAll(removeStudents);

async function check(student: Student, messages: unknown) {
  const outcome = await checkConversation(student.client, admin, student.id, messages);
  if (outcome.kind !== "checked") throw new Error(outcome.message);
  return outcome;
}

describe("conversations", () => {
  it("starts normally, then asks for money", async () => {
    const first = await check(me, [HELLO]);
    expect(first.check.reasons.filter(({ id }) => !id.startsWith("model"))).toEqual([]);
    const paid = await check(me, [HELLO, OFFER, DEPOSIT]);
    expect(paid.check.result).not.toBe("GOOD_TO_GO");
    expect(paid.check.reasons.map(({ id }) => id)).toEqual(expect.arrayContaining(["asks_fee", "offer_then_payment"]));
    expect((await check(me, [HELLO, OFFER, DEPOSIT, UPI])).check.result).toBe("SCAM");
  });
  it("saves the result and rule names, but no text, and logs nothing", async () => {
    const student = await newStudent();
    const logs = (["log", "info", "warn", "error"] as const).map((method) => vi.spyOn(console, method));
    await check(student, [HELLO, DEPOSIT, UPI]);
    for (const log of logs) expect(log).not.toHaveBeenCalled();
    vi.restoreAllMocks();
    const { data } = await admin.from("checks").select("*").eq("user_id", student.id);
    expect(data).toHaveLength(1);
    expect(data![0]).toMatchObject({ internship_id: null, result: "SCAM", missing: [] });
    for (const id of data![0]!.reasons as string[]) expect(id).toMatch(/^[a-z_]+$/);
    expect(JSON.stringify(data)).not.toMatch(/quickpay|laptop|2,000|marketing/i);
    expect((await admin.from("identifier_reports").select("id").eq("reporter_id", student.id)).data).toEqual([]);
  });
  it("shows how many students reported a UPI ID", async () => {
    const { check: result, identifiers } = await check(me, ["Kindly send it to quickhire.demo@examplebank"]);
    expect(identifiers).toEqual([{ type: "upi", value: "quickhire.demo@examplebank", students: 4, inBlockedPost: true, reportedByYou: false }]);
    expect(result.result).toBe("SCAM");
    expect(result.reasons[0]?.reason).toContain("reported by 4 students");
  });
  it.each([[[]], [["  "]], ["text"], [null], [["a".repeat(40_001)]], [Array(16).fill("hi")], [Array(4).fill("a".repeat(15_001))]])("refuses bad input %#", async (input) => {
    expect((await checkConversation(me.client, admin, me.id, input)).kind).toBe("failed");
  });
  it("reads a long offer letter to the end", async () => {
    const letter = `${`${HELLO}\n`.repeat(200).slice(0, 15_000)}\n${DEPOSIT}\n${UPI}`;
    expect((await check(me, [letter])).check.result).toBe("SCAM");
  });
  it("stops after 20 checks in an hour", async () => {
    const student = await newStudent();
    for (let i = 0; i < 20; i++) await admin.rpc("use_check", { p_user_id: student.id });
    expect(await checkConversation(student.client, admin, student.id, [HELLO])).toMatchObject({ kind: "failed", message: expect.stringContaining("20 checks") });
  });
});

describe("reporting identifiers", () => {
  const upi = { type: "upi", value: "report.test@okaxis" };
  const report = (student: Student, identifiers: unknown, scamType = "payment_request") => reportIdentifiers(student.client, admin, student.id, { identifiers, scamType });

  it("counts each student once", async () => {
    await report(me, [upi]);
    expect(await report(me, [upi])).toMatchObject({ kind: "reported", identifiers: [{ students: 1, reportedByYou: true }] });
    expect(await report(friend, [upi])).toMatchObject({ identifiers: [{ students: 2 }] });
    const seen = await check(await newStudent(), ["My UPI is report.test@okaxis"]);
    expect(seen.identifiers).toMatchObject([{ students: 2, reportedByYou: false }]);
    expect(seen.check.result).toBe("MIGHT_BE_SCAM");
  });
  it.each([
    { type: "upi", value: "Someone@OKAXIS" },
    { type: "upi", value: "person@company.com" },
    { type: "phone", value: "12345" },
    { type: "url", value: "https://a.example" },
    { type: "url", value: "javascript:alert(1)" },
    { type: "email", value: "HR@Fake.example" },
  ])("refuses $value as $type", async (identifier) => {
    expect((await report(me, [identifier])).kind).toBe("failed");
  });
  it("lists and reports an email address, which then counts for other students", async () => {
    const seen = await check(me, [`${OFFER} Reply to HR@email-report.example`]);
    expect(seen.identifiers).toMatchObject([{ type: "email", value: "hr@email-report.example", students: 0 }]);
    await report(me, [{ type: "email", value: "hr@email-report.example" }]);
    expect((await check(friend, ["Offer from hr@email-report.example"])).check.reasons.map(({ id }) => id)).toContain("reported_by_few");
  });
  it("accepts typed sender details when the message has none", async () => {
    expect((await check(me, [OFFER])).identifiers).toEqual([]);
    const typed = (text: string) => reportIdentifiers(me.client, admin, me.id, { identifiers: [], typed: text, scamType: "fake_internship" });
    expect(await typed("Typed.HR@typed-report.example")).toMatchObject({ kind: "reported", identifiers: [{ type: "email", value: "typed.hr@typed-report.example", students: 1, reportedByYou: true }] });
    expect(await typed("+91 98765 01234")).toMatchObject({ identifiers: [{ type: "phone", value: "9876501234" }] });
    expect(await typed("the HR person")).toMatchObject({ kind: "failed", message: expect.stringContaining("doesn't look like") });
  });
  it("never lists or reports a college address", async () => {
    vi.stubEnv("ALLOWED_EMAIL_DOMAINS", "college.example");
    expect((await check(me, ["Hi student@college.example, you are selected."])).identifiers).toEqual([]);
    expect(await report(me, [{ type: "email", value: "student@college.example" }])).toMatchObject({ kind: "failed", message: expect.stringContaining("College") });
    vi.unstubAllEnvs();
  });
  it("refuses an empty list or unknown scam type", async () => {
    expect((await report(me, [])).kind).toBe("failed");
    expect((await report(me, [upi], "nonsense")).kind).toBe("failed");
  });
});
