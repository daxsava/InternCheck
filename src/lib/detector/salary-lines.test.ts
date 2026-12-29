import { describe, expect, it } from "vitest";
import { runRules } from "./rules";

const ids = (text: string) => runRules({ texts: [text] }).map(({ id }) => id);

describe("salary lines are not fees", () => {
  it.each(["CTC (Post Internship): ₹12-15 LPA", "Placement: ₹6 LPA", "Internship: ₹10,000 per month", "Stipend during internship: ₹15,000"])("%s", (text) => {
    expect(ids(text)).not.toContain("asks_fee");
  });

  it.each(["Internship fee: ₹999", "Pay ₹999 for the internship", "Placement charges ₹5,000", "₹2,000 internship deposit", "Registration: ₹999"])("still catches: %s", (text) => {
    expect(ids(text)).toContain("asks_fee");
  });
});
