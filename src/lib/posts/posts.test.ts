import { describe, expect, it } from "vitest";
import { todayInIndia } from "../dates";
import { fieldsFromText, fillEmpty, findDate } from "./from-screenshot";
import { EMPTY_POST, postSchema } from "./schema";

const valid = { ...EMPTY_POST, company: "GreenVolt", role: "Data Intern", chargesFee: "no" };
const errors = (change: object) => {
  const parsed = postSchema.safeParse({ ...valid, ...change });
  return parsed.success ? [] : parsed.error.issues.map((issue) => issue.path[0]);
};

describe("post form", () => {
  it("accepts an incomplete post, so the bot can say what is missing", () => expect(errors({ company: "", role: "" })).toEqual([]));
  it("requires the charges question", () => expect(errors({ chargesFee: "" })).toEqual(["chargesFee"]));
  it("requires an amount and reason after Yes", () => {
    expect(errors({ chargesFee: "yes" })).toEqual(["feeAmount", "feeReason"]);
    expect(errors({ chargesFee: "yes", feeAmount: "0", feeReason: "kit" })).toEqual(["feeAmount"]);
    expect(postSchema.parse({ ...valid, chargesFee: "yes", feeAmount: "₹1,500", feeReason: "kit" }).fee_amount).toBe(1500);
  });
  it("drops fee details unless the answer is Yes", () => {
    expect(postSchema.parse({ ...valid, feeAmount: "999", feeReason: "kit" })).toMatchObject({ fee_amount: null, fee_reason: null });
  });
  it.each([["https://a.example/x", "https://a.example/x"], ["http://a.example", "http://a.example/"], ["a.example/apply", "https://a.example/apply"], ["", ""]])("accepts the link %j", (link, saved) =>
    expect(postSchema.parse({ ...valid, applicationLink: link }).application_link).toBe(saved),
  );
  it.each(["javascript:alert(1)", "data:text/html,hi", "ftp://a.example", "file:///etc/passwd", "https://google.com@evil.example", "hello", "https://a.example/x y", "//evil"])("refuses the link %j", (link) =>
    expect(errors({ applicationLink: link })).toEqual(["applicationLink"]),
  );
  it("refuses past and impossible deadlines", () => {
    expect(errors({ deadline: "2020-01-01" })).toEqual(["deadline"]);
    expect(errors({ deadline: "2027-02-31" })).toEqual(["deadline"]);
    expect(errors({ deadline: todayInIndia() })).toEqual([]);
  });
  it("saves pay in one consistent way", () => {
    expect(postSchema.parse({ ...valid, pay: "unpaid", stipend: "₹5" })).toMatchObject({ stipend: "Unpaid", is_paid: false });
    expect(postSchema.parse({ ...valid, pay: "paid", stipend: "₹5,000/month" })).toMatchObject({ stipend: "₹5,000/month", is_paid: true });
    expect(postSchema.parse(valid)).toMatchObject({ stipend: "", is_paid: null });
  });
  it("ignores extra keys such as status", () => {
    expect(postSchema.parse({ ...valid, status: "live", is_demo: true, poster_id: "x" })).not.toHaveProperty("status");
  });
  it("limits lengths", () => expect(errors({ description: "a".repeat(5001), company: "a".repeat(121) })).toEqual(["company", "description"]));
});

it("uses the date in India", () => {
  expect(todayInIndia(new Date("2026-12-29T19:00:00Z"))).toBe("2026-12-30");
  expect(todayInIndia(new Date("2026-12-29T18:00:00Z"))).toBe("2026-12-29");
});

describe("screenshot text", () => {
  const today = "2026-12-29";
  it("fills the form from a poster", () => {
    const text = `We are hiring!\nCompany: GreenVolt Analytics\nRole: Data Analyst Intern\nLocation: Ahmedabad (Hybrid)\nStipend: ₹10,000 per month\nLast date to apply: 15 January\nApply: https://greenvolt.example/careers\nQuestions? people@greenvolt.example`;
    expect(fieldsFromText(text, today)).toMatchObject({
      company: "GreenVolt Analytics", role: "Data Analyst Intern", location: "Ahmedabad", mode: "hybrid", pay: "paid",
      stipend: "₹10,000 per month", deadline: "2027-01-15", applicationLink: "https://greenvolt.example/careers", contact: "people@greenvolt.example",
    });
  });
  it("finds a role and company in a sentence", () => {
    expect(fieldsFromText("Join PaperKite Studio as a UI Design Intern. This is unpaid.", today)).toMatchObject({ company: "PaperKite Studio", role: "UI Design Intern", pay: "unpaid" });
  });
  it("never answers the charges question", () => expect(fieldsFromText("Pay ₹999 registration", today)).not.toHaveProperty("chargesFee"));
  it("handles empty text", () => expect(fieldsFromText("  \n ")).toEqual({}));
  it.each([["10 Jan", "2027-01-10"], ["31 Dec", "2026-12-31"], ["March 3rd, 2027", "2027-03-03"], ["05/02/2027", "2027-02-05"], ["31 Feb", undefined], ["soon", undefined]])("reads the date %s", (text, date) =>
    expect(findDate(text, today)).toBe(date),
  );
  it("keeps what the student already typed", () => {
    const { form, filled } = fillEmpty({ ...EMPTY_POST, company: "Mine" }, { company: "Theirs", role: "Intern" });
    expect(form).toMatchObject({ company: "Mine", role: "Intern" });
    expect(filled).toEqual(["role"]);
  });
});
