import { z } from "zod";

export const BRANCHES = [
  "Computer Engineering", "Information Technology", "Electronics and Communication", "Electrical Engineering",
  "Mechanical Engineering", "Civil Engineering", "Chemical Engineering", "Petroleum Engineering",
  "Business Administration", "Liberal Studies", "Other",
] as const;

export function parseDomains(value: string | undefined): string[] {
  return [...new Set((value ?? "").split(",").map((domain) => domain.trim().toLowerCase().replace(/^@/, "")).filter(Boolean))];
}

/** The whole domain must match, so "pdeu.example.evil.com" does not pass for "pdeu.example". */
export function hasAllowedDomain(email: string, domains: string[]): boolean {
  return domains.includes(email.slice(email.lastIndexOf("@") + 1).toLowerCase());
}

/** Only pages on this site, so a link cannot send someone elsewhere after they sign in. */
export function safeNextPath(value: unknown): string {
  if (typeof value !== "string" || !/^\/(?![/\\])/.test(value) || /[\u0000-\u001f\\]/.test(value)) return "/internships";
  return value;
}

const email = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address."));

export const signInSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password.").max(72),
});

export const signUpSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name.").max(80, "Use 80 characters or fewer."),
  email,
  password: z.string().min(8, "Use at least 8 characters.").max(72, "Use 72 characters or fewer."),
  branch: z.enum(BRANCHES, "Choose your branch."),
  year: z.enum(["1", "2", "3", "4", "5"], "Choose your year."),
});
