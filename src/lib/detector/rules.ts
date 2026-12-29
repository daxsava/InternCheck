/** Hand-written scam rules. They work alongside the trained model and need no data. */

import { KNOWN_COMPANIES, claimedCompany, imitatedCompany, isFreeEmail, isOfficialSite, isShortener } from "./companies";
import { type Identifier, type IdentifierType, hostOf, normaliseUnicode, reportableIdentifiers, scanIdentifiers } from "./identifiers";
import { type LinkLookup, type LinkReport, judgeLinks } from "./links";
import { MONEY, type Segment, isNegated, toSegments } from "./segments";

export type Severity = "strong" | "warning";

export type RuleId =
  | "asks_secret"
  | "fee_with_pressure"
  | "fee_with_upi"
  | "reported_by_many"
  | "asks_fee"
  | "poster_says_fee"
  | "no_interview"
  | "offer_then_payment"
  | "reported_by_few"
  | "seen_in_blocked_post"
  | "unrealistic_pay"
  | "guaranteed_outcome"
  | "pressure"
  | "short_link"
  | "imitation_link"
  | "imitation_email"
  | "asks_identity"
  | "identity_to_imitation"
  | "company_link_mismatch"
  | "link_goes_elsewhere"
  | "link_missing"
  | "free_email_big_company"
  | "chat_only_hiring";

export interface RuleHit {
  id: RuleId;
  severity: Severity;
  /** Plain-English reason, safe to show to students. */
  reason: string;
}

export interface CampusMatch extends Identifier {
  /** How many different students reported it. */
  students: number;
  /** True if it appeared in an earlier post the bot blocked. Never counted as a student report. */
  inBlockedPost: boolean;
}

export interface RuleInput {
  /** One text for a post, or a conversation with the oldest message first. */
  texts: string[];
  /** Form fields, for internship posts only. */
  post?: {
    company?: string;
    stipend?: string;
    contact?: string;
    applicationLink?: string;
    chargesFee?: "no" | "yes" | "not_sure";
  };
  campusMatches?: CampusMatch[];
  /** Where the links led when our server opened them. */
  links?: LinkLookup[];
}

interface Hit {
  segment: Segment;
  start: number;
  text: string;
}

/** Every match that is not negated and passes the optional check. */
function findAll(segments: Segment[], pattern: RegExp, accept: (segment: Segment, start: number, end: number) => boolean = () => true): Hit[] {
  const global = new RegExp(pattern.source, "g");
  return segments.flatMap((segment) =>
    [...segment.text.matchAll(global)]
      .filter((match) => {
        const end = match.index + match[0].length;
        return !isNegated(segment, match.index, end) && accept(segment, match.index, end);
      })
      .map((match) => ({ segment, start: match.index, text: match[0] })),
  );
}

// ---------------------------------------------------------------- OTPs and passwords

const SECRET =
  "(?:otp|one[ -]time (?:password|code|pin)|verification code|(?:\\d[ -]?digit )?code (?:you|sent|received|that|which)|upi pin|atm pin|m-?pin|pin number|cvv|password|(?:debit|credit|atm)? ?card (?:number|details)|(?:net ?banking|bank account|bank) (?:details|password|login))";
const HINGLISH_GIVE = "(?:batao|bata do|batana|bataiye|bhejo|bhej do|bhejna|bhejiye|do|dedo|de do|dena|dijiye|share kar\\w*|send kar\\w*)";

const ASKS_SECRET = new RegExp(
  `\\b(?:send|share|tell|give|provide|forward|submit|reply with|confirm|need|require|sharing|sending|disclose)\\b(?:\\s+(?!tokmoney)\\S+){0,5}?\\s+${SECRET}\\b` +
    `|\\benter\\b(?:\\s+\\S+){0,3}?\\s+(?:upi pin|atm pin|m-?pin|cvv|card (?:number|details))\\b` +
    `|\\b${SECRET}\\s+(?:\\S+\\s+){0,2}?${HINGLISH_GIVE}\\b` +
    `|\\b${SECRET}\\s+(?:\\S+\\s+){0,6}?(?:must|should|has to|needs to|to) be (?:shared|sent|given|forwarded|provided)\\b` +
    `|\\b${SECRET}\\s+(?:chahiye|is (?:needed|required) (?:by|to))\\b`,
);

/** "Build a service that sends an OTP" describes the work, not a request. */
const describesWork = (segment: Segment, start: number) =>
  /\b(?:build\w*|develop\w*|implement\w*|design\w*|integrat\w*|test\w*|creat\w*|cod\w+)\b/.test(segment.text.slice(0, start));

// ---------------------------------------------------------------- Identity documents

const ID_DOCUMENT = "(?:aadh?aa?r|adhaa?r|pan (?:card|number|details|copy)|passport(?![ -]size))";
/** "Bring your Aadhaar card" is left out, because offices do ask to see one at the gate. */
const ASKS_IDENTITY = new RegExp(
  `\\b(?:send|share|upload|submit|provide|attach|forward|give|e?mail|whatsapp|(?:send|shar|upload|submitt|provid|attach)ing)\\b(?:\\s+\\S+){0,8}?\\s+${ID_DOCUMENT}\\b` +
    `|\\b${ID_DOCUMENT}\\s+(?:\\S+\\s+){0,3}?${HINGLISH_GIVE}\\b`,
);

// ---------------------------------------------------------------- Fees

const FEE_ITEM =
  "(?:registration|training(?: kit| material| program(?:me)?)?|laptop|certificat(?:e|ion)|background (?:check|verification)|document(?:ation)?(?: verification)?|verification|processing|onboarding|joining(?: kit)?|uniform|id card|course|starter kit|kit|offer letter|application|enrol?lment|interview|security|insurance|courier|software|material|placement|internship|seat)";
const FEE_ADJECTIVE = "(?:refundable|non[ -]?refundable|one[ -]time|small|nominal|token|minimal|caution|mandatory|compulsory|advance|upfront|initial)";
const FEE_NOUN = "(?:fees?|charges?|deposit|payment|cost|amount|money)";
const PAY_VERB = "(?:pay|paying|deposit|remit|transfer|send|sending)";

const FEE_PATTERNS: RegExp[] = [
  // "registration fee", "refundable laptop deposit", "caution money"
  new RegExp(`\\b(?:${FEE_ITEM}|${FEE_ADJECTIVE})(?:\\s+(?:${FEE_ITEM}|${FEE_ADJECTIVE}))*\\s+${FEE_NOUN}\\b`),
  // "pay ₹999", "send us ₹500"
  new RegExp(`\\b${PAY_VERB}\\b(?:\\s+(?!tokmoney)\\S+){0,4}?\\s+tokmoney\\b`),
  // "gpay 299": an amount with no currency
  /\b(?:pay|g ?pay|google pay|phone ?pe|paytm)\b(?:\s+(?!tokmoney)\S+){0,3}?\s+\d{2,6}\b(?!\s*(?:%|\/|per|a|hours?|days?|weeks?|months?|students?|people|interns?)\b)/,
  /\b(?:clear|settle|pay)\b(?:\s+\S+){0,4}?\s+dues\b/,
  // "20% of your first salary"
  /\b\d{1,3} ?% (?:of|from) (?:your |the |my )?(?:first|1st)(?: month'?s?)? (?:salary|stipend|pay)\b/,
  // "pay the fee", "pay for training"
  new RegExp(`\\b${PAY_VERB}\\b(?:\\s+\\S+){0,4}?\\s+(?:fees?|charges|deposit)\\b`),
  new RegExp(`\\b(?:pay|paying)\\s+(?:\\S+\\s+){0,2}?for\\s+(?:\\S+\\s+){0,3}?${FEE_ITEM}\\b`),
  // "₹1,500 training kit", "₹999 for registration", "fee of ₹500", "registration: ₹999"
  new RegExp(`\\btokmoney\\s+(?:(?:as|for|towards|the|a|your|only|is|${FEE_ADJECTIVE})\\s+){0,4}(?:${FEE_ITEM}|fees?|charges|deposit)\\b`),
  new RegExp(`\\b(?:fees?|charges|deposit|${FEE_ITEM})\\s*(?::|=|is|are|of|worth)?\\s*(?:only\\s+)?tokmoney\\b`),
  // "₹1200 has to be paid"
  /\btokmoney\s+(?:has to|have to|needs to|need to|must|should|is to|to)\s+be\s+(?:paid|sent|deposited|transferred)\b/,
  // "buy the training kit"
  /\b(?:buy|purchase)\b(?:\s+\S+){0,4}?\s+(?:laptop|kit|training|course|certificate|uniform|software licen[cs]e)\b/,
  // "mandatory paid training"
  /\b(?:mandatory|compulsory|must|required to)\b(?:\s+\S+){0,4}?\s+paid (?:training|course|certification)\b/,
  /\bpaid (?:training|course|certification)\b(?:\s+\S+){0,2}?\s+(?:is|are) (?:mandatory|compulsory|required)\b/,
  // Money requests with no amount
  /\b(?:pay (?:now|first|online|today|immediately|upfront|in advance|the amount|on this|to this|to confirm|karo|kar do|karna|kare|karein)|send (?:us )?(?:the )?money|make (?:the |a |your )?payment|scan (?:the|this) qr|payment (?:is )?(?:required|mandatory|needed))\b/,
  // Hinglish and Hindi
  /\b(?:fees?|paisa|paise|rupaye|payment|amount|deposit|tokmoney|\d{2,6})\s+(?:\S+\s+){0,2}?(?:bharo|bharoge|bharenge|bhar do|bharna|bharni|bhariye|bhejo|bhej do|bhejna|bhejiye|jama|dena|deni|de do|dedo|dijiye|daalo|padega|padegi|lagega|lagegi|lagenge|transfer kar\w*|kar do|karo|karna)\b/,
  /(?:फीस|शुल्क|पैसे|पैसा|रुपये|tokmoney)\s*(?:\S+\s+){0,2}?(?:भरो|भरें|भेजो|भेजें|जमा|देना|दें|लगेगी|लगेगा)/,
];

/** Money the company pays the student, or work that involves fees. */
function isAskingStudentToPay(segment: Segment, start: number, end: number): boolean {
  const before = segment.text.slice(0, start);
  const match = segment.text.slice(start, end);
  const after = segment.text.slice(end);
  if (/\b(?:we|company|they|employer|client|clients|customers?|users?)\s+(?:(?:will|shall|also|can|to)\s+)*$/.test(before) && /^(?:pay|send|transfer|deposit)/.test(match)) return false;
  if (/\b(?:reimburs\w*|waive[ds]?|sponsor\w*|(?:covered|borne|paid) by (?:us|the company|company)|(?:we|company) (?:covers?|bears?|pays? for))\b/.test(segment.text)) return false;
  if (/\b(?:explain|manage|calculate|reconcile|track|analy[sz]e|prepare|process|review|questions|about|stipend|salary|earn|get|receive|win)\b(?:\s+\S+){0,3}\s*$/.test(before) && !/^(?:pay|send|transfer|deposit|buy|purchase)/.test(match)) return false;
  // "Pay ₹10,000 per month" states a stipend, unless a fee is named.
  const namesFee = /\b(?:fees?|charges|deposit)\b/.test(match);
  if (/tokmoney$/.test(match) && !namesFee && /^\s*(?:-\s*tokmoney\s*)?(?:\/|per\b|a\b|an\b|each\b|every\b)?\s*(?:months?|monthly|weeks?|weekly|days?|daily|hours?|hourly|hr|pm|p\/m|stipend|salary)\b/.test(after)) return false;
  // "CTC (Post Internship): ₹12 LPA" and "Placement: ₹6 LPA" state what the student earns.
  if (/^(?:internship|placement)\s*(?::|=|is|are|of|worth)?\s*(?:only\s+)?tokmoney$/.test(match)) return false;
  if (!namesFee && /^\s*(?:stipend|allowance|bonus|support|reimbursement|budget|period|phase|provided)\b/.test(after)) return false;
  // "Internship payment", "security amount" with no request is too vague to use.
  if (/\b(?:payment|cost|amount|money)$/.test(match) && !/^(?:make|send|pay)\b/.test(match) && !/tokmoney|tokupi|\b(?:pay|send|required|mandatory|needed|must|first|refundable|caution|security|advance|upfront)\b/.test(segment.text)) return false;
  // "Interns build payment processing" and "application security" are job content.
  return !(describesWork(segment, start) && !/tokmoney|\bpay\b/.test(match));
}

const FEE_LABELS: [RegExp, string][] = [
  [/laptop/, "a laptop"],
  [/background/, "a background check"],
  [/certificat/, "a certificate"],
  [/training|course/, "training"],
  [/registration/, "registration"],
  [/refundable|deposit|caution|security/, "a deposit"],
];

function feeReason(hits: Hit[]): string {
  const segments = hits.map((hit) => hit.segment.text).join(" ");
  const label = FEE_LABELS.find(([pattern]) => pattern.test(segments))?.[1];
  return label
    ? `It asks for money for ${label}. A genuine internship should not ask you to pay.`
    : "It asks you to pay money. A genuine internship should not ask you to pay.";
}

// ---------------------------------------------------------------- Other wording rules

const PRESSURE = new RegExp(
  [
    "\\b(?:only (?:for )?today|today only|valid (?:only )?(?:for |till |until )?(?:today|tonight)|(?:offer|link|seat) (?:ends|expires|closes) (?:today|tonight|soon|in))\\b",
    "\\b(?:last|only|just|few|limited|hardly)(?: \\d+| few| two| three)? (?:seats?|slots?|spots?|vacanc(?:y|ies)|openings?)(?: left| remaining| available)?\\b",
    "\\b(?:hurry(?: up)?|act (?:now|fast)|last chance|final (?:call|reminder|warning)|before it'?s too late|filling fast|don't miss|do not miss)\\b",
    "\\b(?:pay|confirm|deposit|transfer|send)\\b(?:\\s+\\S+){0,6}?\\s+(?:now|today|tonight|immediately|urgently|asap|within \\d+ (?:hours?|hrs?|minutes?|mins?))\\b",
    "\\b(?:lead to|or|otherwise|else)\\b(?:\\s+\\S+){0,6}?\\s+(?:cancel\\w*|reject\\w*|forfeit\\w*)\\b",
    "\\b(?:offer|seat|application|selection)\\s+(?:will|shall) be (?:cancel\\w*|reject\\w*|forfeit\\w*|given to)\\b",
    "\\b(?:sirf aaj|aaj hi|aaj hee|jaldi (?:karo|kare|karein|bhejo|bharo)|turant|abhi (?:bhejo|bharo|pay)|aakhri|last date aaj)\\b",
  ].join("|"),
);

const OFFER_LETTER = /\b(?:offer|appointment|joining|confirmation|selection|welcome) letter\b|\bletter of (?:offer|appointment)\b/;
const SELECTED = /\byou (?:are|were|have been|'?ve been) (?:\w+ )?(?:selected|shortlisted|hired|chosen)\b/;
const NO_INTERVIEW =
  /\b(?:without|no|bina)\s+(?:any |an |a |kisi )?interviews?\b|\bdirect(?:ly)?\s+(?:selection|joining|selected|hired|hiring|offer letter)\b|\b(?:selected|hired|shortlisted) directly\b|\binterview (?:is )?(?:not (?:required|needed)|nahi)\b/;

const GUARANTEED = new RegExp(
  "\\b(?:100 ?%|guaranteed?|guarantees?|assured|pakk[ai]|confirmed?)\\s+(?:(?:a|an|the|your|you|paid|full|time|monthly|weekly|daily|of)\\s+){0,5}(?:job|jobs|income|earnings?|placements?|selection|naukri|returns?)\\b" +
    "|\\b(?:job|income|placement|earnings?|selection)\\s+(?:is |are )?(?:100 ?% )?(?:guaranteed?|assured|pakki)\\b",
);

const LOW_SKILL_WORK =
  /\b(?:data entry|typing|copy[ -]?paste|form filling|ad posting|like (?:videos|posts)|liking (?:videos|posts)|watch(?:ing)? videos|simple tasks?|easy tasks?|online tasks?|rating (?:hotels|products|apps))\b/;

interface Pay {
  perMonth: number;
}

const HOURS_PER_MONTH = 160;
const PERIODS: [RegExp, number][] = [
  [/^(?:hour|hr)/, HOURS_PER_MONTH],
  [/^(?:day|daily|roz)/, 25],
  [/^(?:week|hafte)/, 4.33],
  [/^(?:month|pm|p\/m|mahine)/, 1],
];
/** Generous on purpose: some large companies do pay interns more than ₹1 lakh a month. */
const MAX_MONTHLY_PAY = 150_000;
const MAX_WEEKLY_PAY_MONTHLY = 80_000;
const MAX_LOW_SKILL_MONTHLY = 40_000;

function rupees(raw: string): number {
  const number = Number(/\d[\d,]*(?:\.\d+)?/.exec(raw)?.[0].replace(/,/g, "") ?? 0);
  if (/crores?|cr\b/i.test(raw)) return number * 10_000_000;
  if (/lakhs?|lacs?/i.test(raw)) return number * 100_000;
  if (/k\b/i.test(raw)) return number * 1_000;
  return number;
}

/** Amounts with a pay period, converted to a month. Yearly packages (LPA) are ignored. */
function findPay(text: string): (Pay & { short: boolean })[] {
  const clean = normaliseUnicode(text).toLowerCase();
  // "earn 5000 daily" has no currency sign.
  const amounts = clean.replace(/\b(earn|kamao|income of|make)((?:\s+(?:up ?to|around|over|min(?:imum)?))?)\s+(\d[\d,]{2,})/g, "$1$2 ₹$3");
  return findAmounts(amounts);
}

function findAmounts(clean: string): (Pay & { short: boolean })[] {
  return [...clean.matchAll(MONEY)].flatMap((match) => {
    if (/lpa|[$€£]/.test(match[0])) return [];
    const after = clean.slice(match.index + match[0].length);
    const before = clean.slice(0, match.index);
    const period =
      /^\s*(?:(?:-|to)\s*(?:₹|rs\.?|inr)?\s*\d[\d,]*k?\s*)?(?:\/|per|a|an|each|every|har)?\s*(hour|hr|day|daily|roz|week|weekly|hafte|month|monthly|pm\b|p\/m|mahine)/.exec(after)?.[1] ??
      /\b(hourly|daily|weekly|monthly)\s+(?:(?:income|earnings?|pay|salary|of|upto|up to)\s+){0,3}$/.exec(before)?.[1];
    if (!period) return [];
    const factor = PERIODS.find(([pattern]) => pattern.test(period))?.[1] ?? 1;
    return [{ perMonth: rupees(match[0]) * factor, short: factor > 1 }];
  });
}

// ---------------------------------------------------------------- Chat-only hiring

const CHAT_APP = "(?:whats ?app|telegram|tg|wa)";
const CHAT_ONLY = new RegExp(
  `\\bonly\\s+(?:\\S+\\s+){0,2}?${CHAT_APP}\\b|\\b${CHAT_APP}\\s+(?:only|par hi|pe hi)\\b` +
    `|\\binterviews?\\s+(?:\\S+\\s+){0,4}?(?:on|via|over|through|by)\\s+${CHAT_APP}\\b|\\b${CHAT_APP}\\s+interview\\b`,
);
const CHAT_CONTACT = new RegExp(
  `\\b(?:contact|apply|message|dm|text|ping|reach|connect|reply|send|share|talk|chat|join)\\b(?:\\s+\\S+){0,6}?\\s+(?:on|via|over|through|to|in|our)\\s+(?:our\\s+|my\\s+)?${CHAT_APP}\\b` +
    `|\\b${CHAT_APP}\\s+(?:me|us|hr|now|your|par|pe|at|on|number|tokphone)\\b`,
);
const CHAT_HOST = /^(?:wa\.me|api\.whatsapp\.com|chat\.whatsapp\.com|t\.me|telegram\.me)$/;

// ---------------------------------------------------------------- Campus reports

const TYPE_LABEL: Record<IdentifierType, string> = { upi: "UPI ID", phone: "phone number", email: "email address", url: "link" };
export const STRONG_REPORT_COUNT = 3;

const studentCount = (count: number) => `${count} student${count === 1 ? "" : "s"}`;

// ---------------------------------------------------------------- All rules

/** Signs that the sender is not the company they name. */
const PRETENDS = new Set<RuleId>(["imitation_link", "imitation_email", "company_link_mismatch", "link_goes_elsewhere", "link_missing", "free_email_big_company"]);

export function identifiersIn(input: Pick<RuleInput, "texts" | "post">): Identifier[] {
  return reportableIdentifiers(scanIdentifiers(allText(input).join("\n")).found);
}

function allText({ texts, post }: Pick<RuleInput, "texts" | "post">): string[] {
  return [...texts, post?.contact ?? "", post?.applicationLink ?? ""].filter((text) => text.trim() !== "");
}

/** What we can say about each link, for the student to see. */
export function describeLinks({ texts, post, links }: Pick<RuleInput, "texts" | "post" | "links">): LinkReport[] {
  return judgeLinks(scanIdentifiers(allText({ texts, post }).join("\n")).found.url, texts.join("\n"), post && (post.company ?? ""), links);
}

/** Runs every rule on the whole post or conversation. Strong signs come first. */
export function runRules(input: RuleInput): RuleHit[] {
  const { texts, post } = input;
  const segments = toSegments(texts);
  const everything = allText(input).join("\n");
  const { found } = scanIdentifiers(everything);
  const hosts = found.url.map(hostOf);
  const hits: RuleHit[] = [];
  const add = (id: RuleId, severity: Severity, reason: string) => {
    if (!hits.some((hit) => hit.id === id && hit.reason === reason)) hits.push({ id, severity, reason });
  };

  if (findAll(segments, ASKS_SECRET, (segment, start) => !describesWork(segment, start)).length > 0) {
    add("asks_secret", "strong", "It asks for an OTP, PIN, password or card details. Never share these with anyone.");
  }

  const fees = FEE_PATTERNS.flatMap((pattern) => findAll(segments, pattern, isAskingStudentToPay));
  const chargesFee = fees.length > 0 || post?.chargesFee === "yes";
  const pressured = findAll(segments, PRESSURE, (segment, start) => !/\b(?:we|our team)\b(?:\s+\S+){0,2}\s*$/.test(segment.text.slice(0, start))).length > 0;

  if (chargesFee && pressured) add("fee_with_pressure", "strong", "It asks for money and rushes you to pay.");
  if (chargesFee && found.upi.length > 0) add("fee_with_upi", "strong", "It asks for money and gives a UPI ID to pay.");

  for (const match of input.campusMatches ?? []) {
    const label = TYPE_LABEL[match.type];
    if (match.students >= STRONG_REPORT_COUNT) add("reported_by_many", "strong", `This ${label} was reported by ${studentCount(match.students)}: ${match.value}`);
    else if (match.students > 0) add("reported_by_few", "warning", `This ${label} was reported by ${studentCount(match.students)}: ${match.value}`);
    if (match.inBlockedPost) add("seen_in_blocked_post", "warning", `This ${label} appeared in an earlier post that the bot blocked: ${match.value}`);
  }

  if (fees.length > 0) add("asks_fee", "warning", feeReason(fees));
  if (post?.chargesFee === "yes") add("poster_says_fee", "warning", "The person who posted this says the company charges money.");

  const isBefore = (sign: (typeof fees)[number]) => fees.some((fee) => comesAfter(fee, sign));
  if (findAll(segments, OFFER_LETTER).some(isBefore)) {
    add("offer_then_payment", "warning", "It mentions an offer letter and then asks for money. This is a common scam pattern.");
  } else if (findAll(segments, SELECTED, (segment, start) => !/\b(?:if|once|when|after|until|unless)\b[^,.]*$/.test(segment.text.slice(0, start))).some(isBefore)) {
    add("offer_then_payment", "warning", "It says you are selected and then asks for money. This is a common scam pattern.");
  }

  const skipsInterview = segments.some((segment) =>
    [...segment.text.matchAll(new RegExp(NO_INTERVIEW.source, "g"))].some(
      (match) => !/\b(?:no (?:one|candidates?|students?|interns?|selection)|not|never|nobody|none|cannot|don't)\b/.test(segment.text.slice(0, match.index)),
    ),
  );
  if (skipsInterview) add("no_interview", "warning", "It offers selection without an interview.");

  const payText = [...texts, post?.stipend ?? ""];
  const lowSkill = LOW_SKILL_WORK.test(everything.toLowerCase());
  const tooGood = payText.flatMap(findPay).some(
    ({ perMonth, short }) => perMonth > MAX_MONTHLY_PAY || (short && perMonth > MAX_WEEKLY_PAY_MONTHLY) || (lowSkill && perMonth > MAX_LOW_SKILL_MONTHLY),
  );
  if (tooGood) add("unrealistic_pay", "warning", "The pay looks unrealistically high for this work.");

  if (findAll(segments, GUARANTEED).length > 0) add("guaranteed_outcome", "warning", "It guarantees a job, selection or income. Genuine employers cannot promise this.");
  if (pressured) add("pressure", "warning", "It pressures you to act quickly.");
  if (hosts.some(isShortener)) add("short_link", "warning", "It uses a shortened link that hides where it goes.");

  const imitated = hosts.map(imitatedCompany).find((name) => name !== null);
  if (imitated) add("imitation_link", "warning", `A link uses the name ${imitated}, but it is not a known ${imitated} website.`);

  const emailHosts = found.email.map((email) => email.split("@")[1] ?? "");
  const imitatedSender = emailHosts.map(imitatedCompany).find((name) => name !== null);
  if (imitatedSender) add("imitation_email", "warning", `An email address uses the name ${imitatedSender}, but it is not a known ${imitatedSender} address.`);

  for (const { verdict, note, host, leadsTo, company } of describeLinks(input)) {
    // The imitation rule already covers a link that uses the company's name.
    if (verdict === "mismatch" && !(company !== null && imitatedCompany(host) === company)) add("company_link_mismatch", "warning", `Check the link ${host}${leadsTo ? ` (opens ${leadsTo})` : ""}. ${note}`);
    if (verdict === "elsewhere") add("link_goes_elsewhere", "warning", `A link is misleading. ${note}`);
    if (verdict === "missing") add("link_missing", "warning", `The website ${host} doesn't exist.`);
  }

  const claimed = found.email.some(isFreeEmail) ? claimedCompany(texts.join("\n"), post?.company) : null;
  if (claimed) add("free_email_big_company", "warning", `It claims to be from ${claimed} but uses a free email address.`);

  if (findAll(segments, ASKS_IDENTITY, (segment, start) => !describesWork(segment, start)).length > 0) {
    const pretends = hits.some(({ id }) => PRETENDS.has(id));
    const official = [...hosts, ...emailHosts].some((host) => KNOWN_COMPANIES.some(({ name }) => isOfficialSite(host, name)));
    if (pretends) add("identity_to_imitation", "strong", "It asks for your Aadhaar, PAN or passport, and the sender or link doesn't match the company. Don't send any documents.");
    else if (!official) add("asks_identity", "warning", "It asks for your Aadhaar, PAN or passport. Check with the company through its own website before you send any documents.");
  }

  const chatOnly = findAll(segments, CHAT_ONLY).length > 0;
  const chatContact = findAll(segments, CHAT_CONTACT, (segment, start) => !describesWork(segment, start)).length > 0 || hosts.some((host) => CHAT_HOST.test(host));
  const officialRoute = hosts.some((host) => !CHAT_HOST.test(host) && !isShortener(host)) || found.email.some((email) => !isFreeEmail(email));
  if (chatOnly || (chatContact && !officialRoute)) {
    add("chat_only_hiring", "warning", "It moves the hiring process to WhatsApp or Telegram.");
  }

  return hits.sort((a, b) => Number(b.severity === "strong") - Number(a.severity === "strong"));
}

function comesAfter(later: Hit, earlier: Hit): boolean {
  if (later.segment.message !== earlier.segment.message) return later.segment.message > earlier.segment.message;
  if (later.segment.index !== earlier.segment.index) return later.segment.index > earlier.segment.index;
  return later.start > earlier.start;
}
