import { expect, it } from "vitest";
import { parseFilters, searchConditions } from "./filters";

it("reads valid filters and ignores the rest", () => {
  expect(parseFilters({ q: " data  analyst ", mode: "remote", pay: "paid", field: "Data" })).toEqual({ q: "data analyst", mode: "remote", pay: "paid", field: "Data" });
  expect(parseFilters({ mode: "toString", pay: "x", field: "Nope", q: ["a", "b"] })).toEqual({ q: "", mode: undefined, pay: undefined, field: undefined });
});
it("keeps query syntax out of the search", () => {
  expect(parseFilters({ q: "a%,status.eq.blocked)(*_\\" }).q).toBe("a status eq blocked");
  expect(parseFilters({ q: "डेटा इंटर्न" }).q).toBe("डेटा इंटर्न");
  expect(searchConditions("")).toEqual([]);
  expect(searchConditions("a b")).toHaveLength(2);
});
