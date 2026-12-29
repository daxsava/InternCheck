import { expect, it } from "vitest";
import { checkMessages } from "./decide";

const ids = (messages: string[]) => checkMessages(messages).reasons.map(({ id }) => id);
const HARMLESS = "Thank you for your time. Our office is open from nine to five and the team works on reports for local clients. Details are on https://company.example/about";

it("keeps earlier warnings after a harmless message", () => {
  for (const scam of ["Contact HR on WhatsApp to apply", "Pay ₹999 registration fee today", "Share the OTP you received", "Selected without interview"]) {
    const before = ids([scam]);
    expect(before.length).toBeGreaterThan(0);
    expect(ids([scam, HARMLESS, HARMLESS])).toEqual(expect.arrayContaining(before));
  }
});
it("never lowers the score or softens a scam result as messages are added", () => {
  const scam = "Earn money from home with easy data entry work. No experience needed, weekly payment, start immediately and make cash online.";
  const alone = checkMessages([scam]);
  const later = checkMessages([scam, HARMLESS, HARMLESS, HARMLESS]);
  expect(alone.riskScore).not.toBeNull();
  expect(later.riskScore!).toBeGreaterThanOrEqual(alone.riskScore!);
});
it("finds nothing in a normal conversation with an interview, offer letter and stipend", () => {
  const hits = ids([
    "Hi, thanks for applying. Your interview is on Monday at 11 am with our design lead.",
    "Congratulations, you are selected. Your offer letter is attached.",
    "Your stipend is ₹10,000 per month. We will provide a laptop, and you get a certificate on completion. We never charge any fee.",
  ]);
  expect(hits.filter((id) => !id.startsWith("model"))).toEqual([]);
});
it("checks the longest allowed conversation quickly", () => {
  const start = performance.now();
  checkMessages(Array.from({ length: 15 }, () => `${HARMLESS} Pay ₹999 to a@okaxis. `.repeat(6)));
  expect(performance.now() - start).toBeLessThan(1500);
});
