/** Finds UPI IDs, emails, phone numbers and links in text, and normalises them. */

export type IdentifierType = "upi" | "phone" | "email" | "url";

export interface Identifier {
  type: IdentifierType;
  /** Normalised value, used to match campus reports. */
  value: string;
}

export interface FoundIdentifiers {
  upi: string[];
  email: string[];
  phone: string[];
  url: string[];
}

/** Used only where the text is ambiguous. Unknown handles are still accepted when no dot follows. */
const KNOWN_UPI_HANDLES =
  "okaxis|oksbi|okhdfcbank|okicici|ybl|ibl|axl|paytm|ptyes|ptaxis|pthdfc|ptsbi|apl|yapl|upi|sbi|hdfcbank|icici|axisbank|kotak|barodampay|freecharge|jupiteraxis|fam|airtel|postbank";

const TLDS =
  "com|in|org|net|co|io|edu|gov|ai|app|dev|xyz|site|online|top|info|link|live|club|shop|store|tech|work|jobs|careers|website|space|icu|buzz|me|ly|gl|gd|to|cc|biz|us|uk|example";

// Lengths are capped so that long junk text cannot slow the patterns down.
// Square brackets end a link, so that "[https://a.in](https://a.in)" is not read as one long address.
const URL_WITH_SCHEME = /\b(?:https?:\/\/|www\.)[^\s<>"'[\]]+/gi;
const EMAIL = /[a-z0-9._%+-]{1,64}@[a-z0-9-]{1,63}(?:\.[a-z0-9-]{1,63}){0,4}\.[a-z]{2,24}/gi;
const KNOWN_UPI = new RegExp(`[a-z0-9][a-z0-9._-]{0,64}\\s?@\\s?(?:${KNOWN_UPI_HANDLES})(?![a-z0-9-])(?!\\.(?:${TLDS})\\b)`, "gi");
const ANY_UPI = /[a-z0-9][a-z0-9._-]{0,64}@[a-z][a-z0-9]{1,63}(?![a-z0-9-])(?!\.[a-z0-9])/gi;
const BARE_URL = new RegExp(`\\b(?:[a-z0-9-]{1,63}\\.){1,5}(?:${TLDS})\\b(?:\\/[^\\s<>"'[\\]]*)?`, "gi");
const PHONE = /(?<![\d.])(?:\+?91[\s-]?|0)?[6-9](?:\d{9}|\d{4}[\s-]\d{5}|\d{2}[\s-]\d{3}[\s-]\d{4})(?!\d)/g;

/** NFKC, straight quotes, no invisible characters. Keeps case and line breaks. */
export function normaliseUnicode(text: string): string {
  return text
    .normalize("NFKC")
    .replace(/[\u200b-\u200f\u2060\ufeff\u00ad]/g, "")
    .replace(/[\u2018\u2019\u02bc`]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2010-\u2015]/g, "-");
}

export function normalisePhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, "").slice(-10);
  return /^[6-9]\d{9}$/.test(digits) ? digits : null;
}

export function normaliseUpi(raw: string): string {
  return raw.replace(/\s/g, "").toLowerCase();
}

/** Host without "www.", plus the path. Query strings and fragments are dropped. */
export function normaliseUrl(raw: string): string | null {
  const trimmed = raw.trim().replace(/[).,;:!?\]}*]+$/, "");
  try {
    const url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    if (!url.hostname.includes(".")) return null;
    return url.hostname.replace(/^www\./, "") + url.pathname.replace(/\/+$/, "");
  } catch {
    return null;
  }
}

export function hostOf(normalisedUrl: string): string {
  return normalisedUrl.split("/")[0] ?? "";
}

/**
 * Finds each identifier and optionally swaps it for a token. The order matters:
 * links first, then emails and UPI IDs (which can start with a phone number).
 */
export function scanIdentifiers(input: string): { found: FoundIdentifiers; tokenised: string } {
  const upi = new Set<string>();
  const email = new Set<string>();
  const phone = new Set<string>();
  const url = new Set<string>();

  const takeUrl = (match: string): string => {
    const value = normaliseUrl(match);
    if (!value) return match;
    url.add(value);
    const chatNumber = /^(?:wa\.me|api\.whatsapp\.com)/.test(value) ? normalisePhone(match) : null;
    if (chatNumber) phone.add(chatNumber);
    const trailing = /[).,;:!?\]}*]+$/.exec(match)?.[0] ?? "";
    return ` tokurl${trailing} `;
  };
  const takeUpi = (match: string): string => {
    const value = normaliseUpi(match);
    upi.add(value);
    const asPhone = value.split("@")[0] ?? "";
    if (/^(?:91)?[6-9]\d{9}$/.test(asPhone)) phone.add(asPhone.slice(-10));
    return " tokupi ";
  };

  const tokenised = normaliseUnicode(input)
    .replace(URL_WITH_SCHEME, takeUrl)
    .replace(KNOWN_UPI, takeUpi)
    .replace(EMAIL, (match) => {
      email.add(match.toLowerCase());
      return " tokemail ";
    })
    .replace(ANY_UPI, takeUpi)
    .replace(BARE_URL, takeUrl)
    .replace(PHONE, (match) => {
      const value = normalisePhone(match);
      if (!value) return match;
      phone.add(value);
      return " tokphone ";
    });

  return { found: { upi: [...upi], email: [...email], phone: [...phone], url: [...url] }, tokenised };
}

export function findIdentifiers(text: string): FoundIdentifiers {
  return scanIdentifiers(text).found;
}

/** The identifiers students can report. */
export function reportableIdentifiers(found: FoundIdentifiers): Identifier[] {
  return [
    ...found.upi.map((value): Identifier => ({ type: "upi", value })),
    ...found.phone.map((value): Identifier => ({ type: "phone", value })),
    ...found.email.map((value): Identifier => ({ type: "email", value })),
    ...found.url.map((value): Identifier => ({ type: "url", value })),
  ];
}
