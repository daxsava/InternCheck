import { describe, expect, it } from "vitest";
import { hasAllowedDomain, parseDomains, safeNextPath, signUpSchema } from "./auth-rules";

describe("email domains", () => {
  const domains = parseDomains(" College.example, @students.example ,,");
  it("reads the list", () => expect(domains).toEqual(["college.example", "students.example"]));
  it.each(["a@college.example", "A@COLLEGE.EXAMPLE"])("allows %s", (email) => expect(hasAllowedDomain(email, domains)).toBe(true));
  it.each(["a@gmail.com", "a@college.example.evil.com", "a@evilcollege.example", "a@sub.college.example", "college.example@evil.com"])("refuses %s", (email) =>
    expect(hasAllowedDomain(email, domains)).toBe(false),
  );
  it("refuses everyone when the list is empty", () => expect(hasAllowedDomain("a@college.example", parseDomains(undefined))).toBe(false));
});

describe("page to open after sign-in", () => {
  it.each(["/check", "/internships/new?x=1"])("keeps %s", (path) => expect(safeNextPath(path)).toBe(path));
  it.each(["https://evil.example", "//evil.example", "/\\evil.example", "javascript:alert(1)", "/\t/evil.example", "", null])("replaces %j", (path) =>
    expect(safeNextPath(path)).toBe("/internships"),
  );
});

it("checks the sign-up form", () => {
  const good = { name: "Asha Rao", email: " Asha@College.example ", password: "longenough", branch: "Other", year: "2" };
  expect(signUpSchema.parse(good).email).toBe("asha@college.example");
  for (const bad of [{ name: " " }, { email: "nope" }, { password: "short" }, { branch: "Magic" }, { year: "9" }]) {
    expect(signUpSchema.safeParse({ ...good, ...bad }).success).toBe(false);
  }
});
