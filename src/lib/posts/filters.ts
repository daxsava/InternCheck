import { FIELDS, MODES, type Mode } from "./schema";

export interface BoardFilters {
  q: string;
  mode?: Mode;
  pay?: "paid" | "unpaid";
  field?: string;
}

/** Reads the board's web address. Anything unexpected is ignored. */
export function parseFilters(params: Record<string, string | string[] | undefined>): BoardFilters {
  const one = (key: string) => (typeof params[key] === "string" ? params[key] : "");
  // Only letters, numbers and spaces reach the database query, where commas and brackets have a meaning.
  const q = one("q").normalize("NFKC").replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim().slice(0, 60);
  const mode = one("mode");
  const pay = one("pay");
  const field = one("field");
  return {
    q,
    mode: Object.hasOwn(MODES, mode) ? (mode as Mode) : undefined,
    pay: pay === "paid" || pay === "unpaid" ? pay : undefined,
    field: (FIELDS as readonly string[]).includes(field) ? field : undefined,
  };
}

/** One condition per word. A post must match all of them, each in any of these columns. */
export function searchConditions(q: string): string[] {
  return q.split(" ").filter(Boolean).slice(0, 6).map((word) => ["role", "company", "description", "location"].map((column) => `${column}.ilike.%${word}%`).join(","));
}
