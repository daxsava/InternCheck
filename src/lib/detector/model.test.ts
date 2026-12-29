import { describe, expect, it } from "vitest";
import { clean } from "./clean";
import { scoreText } from "./model";
import parity from "./parity.json";

describe("TypeScript matches Python", () => {
  it("has at least 50 texts", () => expect(parity.length).toBeGreaterThanOrEqual(50));
  it.each(parity.map((row, i) => [i, row] as const))("text %i", (_, row) => {
    expect(clean(row.text)).toBe(row.cleaned);
    expect(Math.abs(scoreText(row.text).score - row.score)).toBeLessThan(1e-6);
  });
});

describe("cleaning", () => {
  it("hides personal details", () => {
    const text = clean("Mail a.b@c.com, call +91 98765 43210, pay ₹1,500 to x@okaxis, see https://a.example/b?id=7, ref 1234567");
    for (const token of ["tokemail", "tokphone", "tokmoney", "tokupi", "tokurl", "toknum"]) expect(text).toContain(token);
    expect(text).not.toMatch(/\d/);
  });
  it("keeps Hindi and Hinglish words", () => expect(clean("Fees BHARO, फीस भरो")).toBe("fees bharo, फीस भरो"));
});

it("scores 20,000 characters of junk quickly", () => {
  const start = performance.now();
  for (const piece of ["1", "a-", "a@a", "a.", "9 ", "₹1"]) scoreText(piece.repeat(20_000 / piece.length));
  expect(performance.now() - start).toBeLessThan(2_000);
});
