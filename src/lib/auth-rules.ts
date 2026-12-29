import { z } from "zod";

/** Remembers which page to open while the student is away at Google. */
export const NEXT_PAGE_COOKIE = "after-sign-in";

export function parseDomains(value: string | undefined): string[] {
  return [...new Set((value ?? "").split(",").map((domain) => domain.trim().toLowerCase().replace(/^@/, "")).filter(Boolean))];
}

/** The whole domain must match, so "pdeu.example.evil.com" does not pass for "pdeu.example". */
export function hasAllowedDomain(email: string, domains: string[]): boolean {
  return domains.includes(email.slice(email.lastIndexOf("@") + 1).toLowerCase());
}

/** Only pages on this site, so a link cannot send someone elsewhere after they sign in. The checker comes first by default. */
export function safeNextPath(value: unknown): string {
  if (typeof value !== "string" || !/^\/(?![/\\])/.test(value) || /[\u0000-\u001f\\]/.test(value)) return "/check";
  return value;
}

/** Shows the account chooser, and only college accounts when there is one domain. A convenience: the real check comes after. */
export function googleOptions(domains: string[]): Record<string, string> {
  return { prompt: "select_account", ...(domains.length === 1 ? { hd: domains[0]! } : {}) };
}

export const signInSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address.")),
  password: z.string().min(1, "Enter your password.").max(72),
});
