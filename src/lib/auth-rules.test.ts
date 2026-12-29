import { describe, expect, it } from "vitest";
import { googleOptions, hasAllowedDomain, parseDomains, safeNextPath, signInSchema } from "./auth-rules";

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

it("asks Google for college accounts only when there is one domain", () => {
  expect(googleOptions(["college.example"])).toEqual({ prompt: "select_account", hd: "college.example" });
  expect(googleOptions(["a.example", "b.example"])).toEqual({ prompt: "select_account" });
});

it("checks the demo sign-in form", () => {
  expect(signInSchema.parse({ email: " Asha@College.example ", password: "x" }).email).toBe("asha@college.example");
  expect(signInSchema.safeParse({ email: "nope", password: "x" }).success).toBe(false);
  expect(signInSchema.safeParse({ email: "a@college.example", password: "" }).success).toBe(false);
});
