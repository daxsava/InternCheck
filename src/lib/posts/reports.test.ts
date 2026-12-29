import { describe, expect, it } from "vitest";
import { checkPost } from "../detector/decide";
import { addStudentReports, reportSchema } from "./reports";

const form = { type: "asked_for_money", reason: "", stage: "", amount: "", upiId: "" };
const errors = (change: object) => {
  const parsed = reportSchema.safeParse({ ...form, ...change });
  return parsed.success ? [] : parsed.error.issues.map(({ path }) => path[0]);
};

describe("report form", () => {
  it("needs a type, and an explanation only for something else", () => {
    expect(errors({ type: "" })).toEqual(["type"]);
    expect(errors({ type: "other" })).toEqual(["reason"]);
    expect(errors({ type: "fake_company" })).toEqual([]);
  });
  it("keeps stage, amount and UPI ID optional", () => {
    expect(errors({})).toEqual([]);
    expect(reportSchema.parse({ ...form, stage: "after_offer", amount: "₹2,000", upiId: "Pay.Me@OKAXIS" })).toMatchObject({ stage: "after_offer", amount: 2000, upi_id: "pay.me@okaxis" });
  });
  it.each([{ amount: "lots" }, { amount: "0" }, { upiId: "me@gmail.com" }, { upiId: "nope" }, { stage: "never" }])("refuses %j", (change) => expect(errors(change)).toEqual(Object.keys(change)));
  it("drops money details from other report types", () => {
    expect(reportSchema.parse({ ...form, type: "fake_company", amount: "500", upiId: "a@okaxis" })).toMatchObject({ amount: null, upi_id: null });
  });
});

describe("reports in a check", () => {
  const clean = checkPost({ company: "", role: "", description: "", stipend: "", contact: "", applicationLink: "", chargesFee: "no" });
  const none = { amount: null, upi_id: null };
  it("shows how many students reported it, with amounts and UPI IDs", () => {
    const check = addStudentReports(clean, [
      { type: "asked_for_money", amount: 2000, upi_id: "a@okaxis" },
      { type: "asked_for_money", amount: 2000, upi_id: null },
      { type: "fake_company", ...none },
    ]);
    expect(check.result).toBe("MIGHT_BE_SCAM");
    expect(check.reasons.map(({ reason }) => reason)).toEqual(["This post was reported by 3 students. 2 say they were asked for money.", "Amount asked for: ₹2,000", "UPI ID given for payment: a@okaxis"]);
  });
  it("changes nothing without reports, and never softens a scam", () => {
    expect(addStudentReports(clean, [])).toBe(clean);
    expect(addStudentReports({ ...clean, result: "SCAM" }, [{ type: "other", ...none }]).result).toBe("SCAM");
  });
});
