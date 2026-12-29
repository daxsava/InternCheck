import { describe, expect, it } from "vitest";
import { DEMO_POSTS } from "../../../scripts/demo-posts";
import { type PostInput, RESULT_LABELS, checkMessages, checkPost } from "./decide";

const good: PostInput = { ...DEMO_POSTS[0]! };

describe("demo posts, through the real detector", () => {
  it.each(DEMO_POSTS.map((post) => [post.company, post] as const))("%s", (_, post) => {
    const { result, reasons, missing, riskScore } = checkPost(post);
    expect({ result, details: result === post.expected ? null : { reasons, missing, riskScore } }).toEqual({ result: post.expected, details: null });
    const length = post.description.split(/\s+/).length;
    if (post.expected !== "CANT_SAY") expect(length >= 50 && length <= 100).toBe(true);
  });
});

describe("order of results", () => {
  it("a strong sign wins over missing details", () => {
    const check = checkPost({ ...good, company: "", description: "Share your OTP" });
    expect(check.result).toBe("SCAM");
    expect(check.missing).toContain("The company name");
  });
  it("a warning sign with missing details is MIGHT_BE_SCAM and lists them", () => {
    const check = checkPost({ ...good, stipend: "", chargesFee: "yes" });
    expect(check.result).toBe("MIGHT_BE_SCAM");
    expect(check.missing).toEqual(['The stipend, or "Unpaid"']);
  });
  it("missing details alone are CANT_SAY", () => {
    expect(checkPost({ ...good, stipend: "" }).result).toBe("CANT_SAY");
    expect(checkPost({ ...good, applicationLink: "", contact: "someone@gmail.com" }).result).toBe("CANT_SAY");
  });
  it("a warning sign alone is MIGHT_BE_SCAM", () => expect(checkPost({ ...good, chargesFee: "yes" }).result).toBe("MIGHT_BE_SCAM"));
  it("\"Not sure\" alone does not block a post", () => expect(checkPost({ ...good, chargesFee: "not_sure" }).result).toBe("GOOD_TO_GO"));
  it("accepts an official email instead of a link", () => expect(checkPost({ ...good, applicationLink: "" }).result).toBe("GOOD_TO_GO"));
  it("three student reports block a good post", () => {
    expect(checkPost(good, [{ type: "url", value: "nimbusledger.example", students: 3, inBlockedPost: false }]).result).toBe("SCAM");
  });
});

describe("model score on its own", () => {
  const scammy = "Data entry clerk. Earn money from home, no experience needed, high school diploma. Data entry and administrative assistant work, weekly payment. Apply using the link below.";
  it("can hold or block text that breaks no rule", () => {
    const check = checkMessages([scammy]);
    expect(["SCAM", "MIGHT_BE_SCAM"]).toContain(check.result);
    expect(check.reasons.map((r) => r.id).join()).toMatch(/model_(high|medium)/);
    expect(check.topWords).toContain("data entry");
  });
});

describe("scam checker", () => {
  it("does not ask for form fields", () => {
    const check = checkMessages(["Hello, your interview for the design internship is on Monday at 11 am. Please bring your portfolio and college ID."]);
    expect(check.missing).toEqual([]);
    expect(check.result).toBe("GOOD_TO_GO");
  });
  it.each(["", "hi", "ok sir thank you"])("cannot judge %j", (text) => {
    const check = checkMessages([text]);
    expect(check).toMatchObject({ result: "CANT_SAY", riskScore: null });
    expect(check.missing).toHaveLength(1);
  });
  it("cannot judge text full of unknown words", () => {
    expect(checkMessages(["mujhe kal subah aapke daftar mein milna hai kripya samay bata dijiye dhanyavaad"]).result).toBe("CANT_SAY");
  });
  it("gets worse as a conversation turns into a scam", () => {
    const chat = [
      "Hello, thank you for applying to our design team. Can you share your portfolio and tell us about your last project?",
      "You are selected, offer letter attached",
      "Pay ₹2,000 refundable laptop deposit",
      "Send it to nimbus.hr@okaxis",
    ];
    expect([1, 2, 3, 4].map((n) => checkMessages(chat.slice(0, n)).result)).toEqual(["GOOD_TO_GO", "GOOD_TO_GO", "MIGHT_BE_SCAM", "SCAM"]);
  });
});

it("labels never promise anything", () => {
  expect(Object.values(RESULT_LABELS).join(" ")).not.toMatch(/safe|verified|100%/i);
});
