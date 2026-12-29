import { z } from "zod";
import { todayInIndia } from "../dates";
import type { Database } from "../supabase/types";

export const FIELDS = [
  "Software", "Data", "Design", "Mechanical", "Electrical", "Civil", "Chemical", "Energy",
  "Business", "Marketing", "Finance", "Content", "Research", "Other",
] as const;

export const MODES = { remote: "Remote", onsite: "On-site", hybrid: "Hybrid" } as const;
export type Mode = keyof typeof MODES;

/** What the form holds. Everything is text, as typed. */
export interface PostForm {
  company: string;
  role: string;
  description: string;
  field: string;
  mode: string;
  location: string;
  pay: string;
  stipend: string;
  deadline: string;
  contact: string;
  applicationLink: string;
  chargesFee: string;
  feeAmount: string;
  feeReason: string;
}

export const EMPTY_POST: PostForm = {
  company: "", role: "", description: "", field: "", mode: "", location: "", pay: "", stipend: "",
  deadline: "", contact: "", applicationLink: "", chargesFee: "", feeAmount: "", feeReason: "",
};

const text = (max: number) => z.string().trim().max(max, `Use ${max} characters or fewer.`);
const emptyOr = <T extends z.ZodType>(schema: T) => z.union([z.literal("").transform(() => null), schema]);

/** Only web links, and none that hide their real address behind a user name. */
function webLink(value: string): string | null {
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`;
  try {
    const url = new URL(withScheme);
    const allowed = ["http:", "https:"].includes(url.protocol) && url.hostname.includes(".") && !url.username && !url.password;
    return allowed && !/\s/.test(value) && url.href.length <= 500 ? url.href : null;
  } catch {
    return null;
  }
}

/**
 * Most fields may be left empty. The bot then answers "Can't say yet" and lists what is missing,
 * which is more useful than a form error.
 */
export const postSchema = z
  .object({
    company: text(120),
    role: text(120),
    description: text(5000),
    field: emptyOr(z.enum(FIELDS, "Choose a field from the list.")),
    mode: emptyOr(z.enum(["remote", "onsite", "hybrid"], "Choose a mode from the list.")),
    location: text(120),
    pay: emptyOr(z.enum(["paid", "unpaid"])),
    stipend: text(80),
    deadline: emptyOr(z.iso.date("Enter a real date.").refine((date) => date >= todayInIndia(), "This date has passed.")),
    contact: text(200),
    applicationLink: text(500).transform((value, context) => {
      if (value === "") return "";
      const link = webLink(value);
      if (link) return link;
      context.addIssue({ code: "custom", message: "Enter a full web link, such as https://company.com/apply." });
      return z.NEVER;
    }),
    chargesFee: z.enum(["no", "yes", "not_sure"], "Choose an answer."),
    feeAmount: z.string().trim(),
    feeReason: text(200),
  })
  .transform((post, context) => {
    let feeAmount: number | null = null;
    if (post.chargesFee === "yes") {
      feeAmount = Number(post.feeAmount.replace(/[₹,\s]|rs\.?/gi, ""));
      if (!(feeAmount > 0 && feeAmount < 10_000_000)) {
        context.addIssue({ code: "custom", path: ["feeAmount"], message: "Enter the amount in rupees, such as 999." });
      }
      if (post.feeReason === "") context.addIssue({ code: "custom", path: ["feeReason"], message: "Say what the money is for." });
    }
    return {
      company: post.company,
      role: post.role,
      description: post.description,
      field: post.field ?? "",
      mode: post.mode,
      location: post.location,
      stipend: post.pay === "unpaid" ? "Unpaid" : post.pay === "paid" ? post.stipend : "",
      is_paid: post.pay === null ? null : post.pay === "paid",
      deadline: post.deadline,
      contact: post.contact,
      application_link: post.applicationLink,
      charges_fee: post.chargesFee,
      fee_amount: feeAmount,
      fee_reason: post.chargesFee === "yes" ? post.feeReason : null,
    };
  });

export type ValidPost = z.output<typeof postSchema>;

/** A saved post as the form shows it. */
export function toForm(post: Database["public"]["Tables"]["internships"]["Row"]): PostForm {
  return {
    company: post.company,
    role: post.role,
    description: post.description,
    field: post.field,
    mode: post.mode ?? "",
    location: post.location,
    pay: post.is_paid === null ? "" : post.is_paid ? "paid" : "unpaid",
    stipend: post.is_paid ? post.stipend : "",
    deadline: post.deadline ?? "",
    contact: post.contact,
    applicationLink: post.application_link,
    chargesFee: post.charges_fee,
    feeAmount: post.fee_amount === null ? "" : String(post.fee_amount),
    feeReason: post.fee_reason ?? "",
  };
}
