import { describe, expect, it } from "vitest";
import { checkMessages, checkPost } from "./decide";

const GENUINE =
  "Hi Student,\n\nYou're just one step away from moving forward with the Competitive Coder role. You can review the role here.\n\nThe next step is a brief, conversational AI interview where we get to know your experience, skills, and fit for the role.";

describe("messages where only the wording looks like a scam ad", () => {
  it("are not called a scam, and are not cleared either", () => {
    const check = checkMessages([GENUINE]);
    expect(check.reasons.map(({ id }) => id)).toEqual(["model_medium"]);
    expect(check.result).toBe("CANT_SAY");
    expect(check.missing.join(" ")).toMatch(/sender's email address/);
  });
  it("asks only for what the message doesn't already show", () => {
    const check = checkMessages([`${GENUINE}\n\nFrom hr@greenvolt.in, see https://greenvolt.in/jobs`]);
    expect(check.missing.join(" ")).not.toMatch(/email address|link/);
    expect(check.missing).toHaveLength(1);
  });
  it("become a warning as soon as there is a real sign", () => {
    expect(checkMessages([GENUINE, "Please pay ₹500 for registration."]).result).toBe("MIGHT_BE_SCAM");
    expect(checkMessages([GENUINE, "Share the OTP you received."]).result).toBe("SCAM");
  });
  it("still holds an internship post, because other students would see it", () => {
    const post = { company: "GreenVolt", role: "Competitive Coder", description: GENUINE, stipend: "Unpaid", contact: "hr@greenvolt.in", applicationLink: "https://greenvolt.in/jobs", chargesFee: "no" as const };
    expect(checkPost(post).result).toBe("MIGHT_BE_SCAM");
  });
});
