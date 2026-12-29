/** Guesses form fields from screenshot text. The student confirms everything before it is used. */

import { todayInIndia } from "../dates";
import { hostOf, scanIdentifiers } from "../detector/identifiers";
import type { PostForm } from "./schema";

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

function labelled(text: string, labels: string): string | undefined {
  const match = new RegExp(`^[^\\p{L}\\n]*(?:${labels})[ \\t]*(?:name)?[ \\t]*[:\\-–|][ \\t]*(.+)$`, "imu").exec(text);
  return match?.[1]?.trim().replace(/[.,;]+$/, "") || undefined;
}

/** Reads "15 January 2027", "Jan 15", or day-first "15/01/2027". Without a year it takes the next such date. */
export function findDate(text: string, today = todayInIndia()): string | undefined {
  const month = `(${MONTHS.join("|")})[a-z]*`;
  const dayFirst = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?[\\s-]+${month}\\.?,?(?:[\\s-]+(20\\d\\d))?`, "i").exec(text);
  const monthFirst = new RegExp(`\\b${month}\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b,?(?:\\s+(20\\d\\d))?`, "i").exec(text);
  const numeric = /\b(\d{1,2})[/.-](\d{1,2})[/.-](20\d\d)\b/.exec(text);
  const parts = dayFirst ? [dayFirst[1], dayFirst[2], dayFirst[3]] : monthFirst ? [monthFirst[2], monthFirst[1], monthFirst[3]] : numeric ? [numeric[1], numeric[2], numeric[3]] : null;
  if (!parts) return undefined;

  const day = Number(parts[0]);
  const monthNumber = /^\d/.test(parts[1]!) ? Number(parts[1]) : MONTHS.indexOf(parts[1]!.slice(0, 3).toLowerCase()) + 1;
  const make = (year: number) => {
    const date = new Date(Date.UTC(year, monthNumber - 1, day));
    return date.getUTCMonth() === monthNumber - 1 && date.getUTCDate() === day ? date.toISOString().slice(0, 10) : undefined;
  };
  if (parts[2]) return make(Number(parts[2]));
  const thisYear = make(Number(today.slice(0, 4)));
  return thisYear && thisYear >= today ? thisYear : make(Number(today.slice(0, 4)) + 1);
}

export function fieldsFromText(raw: string, today = todayInIndia()): Partial<PostForm> {
  const text = raw.replace(/\r/g, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  if (!text) return {};
  const { found } = scanIdentifiers(text);
  const fields: Partial<PostForm> = { description: text.slice(0, 5000) };

  const role = labelled(text, "role|position|job title|title|profile|internship title|opening|hiring for") ?? /\b((?:[A-Z][\w/&+-]*[ \t]+){1,4}Intern)\b(?!ship)/.exec(text)?.[1];
  if (role) fields.role = role.slice(0, 120);

  const company = labelled(text, "company|organi[sz]ation|employer") ?? /\b(?:[Aa]t|[Jj]oin|[Ww]ith)[ \t]+((?:[A-Z][\w&.'-]*[ \t]*){1,4})/.exec(text)?.[1];
  if (company) fields.company = company.trim().replace(/[.,]+$/, "").slice(0, 120);

  const location = labelled(text, "location|place|city|work location")?.replace(/\s*\((?:hybrid|remote|on[ -]?site)\)/i, "");
  if (location) fields.location = location.slice(0, 120);

  if (/\bhybrid\b/i.test(text)) fields.mode = "hybrid";
  else if (/\b(?:remote|work from home|wfh)\b/i.test(text)) fields.mode = "remote";
  else if (/\b(?:on[ -]?site|in[ -]office|work from office)\b/i.test(text)) fields.mode = "onsite";

  const stipend = labelled(text, "stipend|salary|pay|compensation") ?? /(?:₹|\bRs\.?|\bINR)[ \t]?\d[\d,]*(?:[ \t]?-[ \t]?(?:₹|Rs\.?)?[ \t]?\d[\d,]*)?[ \t]*(?:\/-)?[ \t]*(?:\/|per|a)[ \t]*(?:month|week|day|hour)/i.exec(text)?.[0];
  if (/\bunpaid\b/i.test(stipend ?? text)) fields.pay = "unpaid";
  else if (stipend) Object.assign(fields, { pay: "paid", stipend: stipend.slice(0, 80) });

  const deadline = findDate(/(?:deadline|last date|apply (?:by|before)|closes?(?: on)?|applications? close)[^\n]{0,60}/i.exec(text)?.[0] ?? "", today);
  if (deadline && deadline >= today) fields.deadline = deadline;

  const link = found.url.find((url) => hostOf(url).includes("."));
  if (link) fields.applicationLink = `https://${link}`;
  const contact = found.email[0] ?? found.phone[0];
  if (contact) fields.contact = contact;
  return fields;
}

/** Fills only what the student has left empty. */
export function fillEmpty(form: PostForm, found: Partial<PostForm>): { form: PostForm; filled: (keyof PostForm)[] } {
  const filled = (Object.keys(found) as (keyof PostForm)[]).filter((key) => form[key].trim() === "" && found[key]);
  return { form: { ...form, ...Object.fromEntries(filled.map((key) => [key, found[key]])) }, filled };
}
