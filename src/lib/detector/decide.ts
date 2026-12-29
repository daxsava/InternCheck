/** Combines the model and the rules into one of four results. */

import { hostOf, scanIdentifiers } from "./identifiers";
import { isFreeEmail } from "./companies";
import { MODEL_VERSION, type ModelScore, THRESHOLDS, scoreText } from "./model";
import type { Result } from "./labels";
import type { LinkLookup } from "./links";
import { type CampusMatch, type RuleHit, runRules } from "./rules";

export { GOOD_TO_GO_NOTE, RESULT_LABELS, type Result } from "./labels";

/** The model was trained on ads with at least this many words. */
const MIN_WORDS = 10;

export interface PostInput {
  company: string;
  role: string;
  description: string;
  stipend: string;
  contact: string;
  applicationLink: string;
  chargesFee: "no" | "yes" | "not_sure";
  feeReason?: string;
}

export interface Reason {
  id: RuleHit["id"] | "model_high" | "model_medium" | "student_reports";
  severity: RuleHit["severity"];
  reason: string;
}

export interface CheckResult {
  result: Result;
  reasons: Reason[];
  /** What the student should add, in plain words. */
  missing: string[];
  /** 0 to 100, or null when there is too little text to score. */
  riskScore: number | null;
  topWords: string[];
  modelVersion: string;
}

const PLACEHOLDER = /^(?:unknown|n\/?a|none|not given|not sure|tbd|nil)$/i;
const isBlank = (value: string) => !/[\p{L}\p{N}]/u.test(value) || PLACEHOLDER.test(value.trim());

function missingDetails(post: PostInput): string[] {
  const missing: string[] = [];
  if (isBlank(post.company)) missing.push("The company name");
  if (isBlank(post.role)) missing.push("The role");
  if (isBlank(post.description)) missing.push("A description of the work");
  if (isBlank(post.stipend)) missing.push("The stipend, or \"Unpaid\"");
  const { url, email } = scanIdentifiers(`${post.applicationLink}\n${post.contact}`).found;
  if (!url.some((link) => hostOf(link)) && !email.some((address) => !isFreeEmail(address))) {
    missing.push("An application link or the company's official email");
  }
  return missing;
}

const isTooShort = (scored: ModelScore) => scored.wordCount < MIN_WORDS;
const isReadable = (scored: ModelScore) => !isTooShort(scored) && scored.knownShare >= THRESHOLDS.minKnownShare;

/**
 * Uses the highest readable score among the texts. A post has one text.
 * With `lookFor`, a medium score with no other sign gives "Can't say yet" and lists these things to look for.
 */
function decide(modelTexts: string[], hits: RuleHit[], missing: string[], shortTextHint: string, lookFor: string[] = []): CheckResult {
  const all = modelTexts.map(scoreText);
  const scored = all.filter(isReadable).sort((a, b) => b.score - a.score)[0] ?? all.at(-1)!;
  const readable = isReadable(scored);
  const tooShort = isTooShort(scored);
  const unfamiliar = !tooShort && !readable;
  const score = readable ? scored.score : null;

  const needs = [...missing];
  if (tooShort) needs.push(shortTextHint);
  if (unfamiliar) needs.push("More detail in English. The bot does not know enough of these words");

  const reasons: Reason[] = [...hits];
  const like = scored.topWords.length > 0 ? `: ${scored.topWords.map((word) => `"${word}"`).join(", ")}` : "";
  const high = score !== null && score >= THRESHOLDS.high;
  const medium = score !== null && !high && score >= THRESHOLDS.low;
  if (high) reasons.unshift({ id: "model_high", severity: "strong", reason: `The wording is very close to known scam ads${like}` });
  if (medium) reasons.push({ id: "model_medium", severity: "warning", reason: `Some of the wording is common in scam ads${like}` });

  if (medium && hits.length === 0) needs.push(...lookFor);

  let result: Result;
  if (high || hits.some((hit) => hit.severity === "strong")) result = "SCAM";
  else if (needs.length > 0) result = hits.length > 0 ? "MIGHT_BE_SCAM" : "CANT_SAY";
  else if (hits.length > 0 || medium) result = "MIGHT_BE_SCAM";
  else result = "GOOD_TO_GO";

  return {
    result,
    reasons,
    missing: needs,
    riskScore: score === null ? null : Math.round(score * 100),
    topWords: score === null ? [] : scored.topWords,
    modelVersion: MODEL_VERSION,
  };
}

export function checkPost(post: PostInput, campusMatches: CampusMatch[] = [], links: LinkLookup[] = []): CheckResult {
  const text = `${post.role}\n${post.description}`;
  const hits = runRules({ texts: [text, post.feeReason ?? ""], post, campusMatches, links });
  const missing = missingDetails(post);
  const hint = "A longer description of the work, the team and how students are selected";
  const check = decide([text], hits, missing, hint);
  // An empty description is already listed on its own.
  return isBlank(post.description) ? { ...check, missing: check.missing.filter((item) => item !== hint) } : check;
}

/**
 * Checks a pasted message, or a conversation with the oldest message first. It looks at the conversation
 * as it stood after each message, so a harmless later message can never clear an earlier warning.
 */
export function checkMessages(messages: string[], campusMatches: CampusMatch[] = [], links: LinkLookup[] = []): CheckResult {
  const stages = messages.map((_, i) => messages.slice(0, i + 1));
  const hits = runRules({ texts: messages, campusMatches, links });
  for (const texts of stages.slice(0, -1).reverse()) {
    for (const hit of runRules({ texts, links })) if (!hits.some(({ id }) => id === hit.id)) hits.push(hit);
  }
  // The model learned from job ads, so ordinary emails often score in the middle. That alone is not a warning.
  const { email, url } = scanIdentifiers(messages.join("\n")).found;
  const lookFor = [
    ...(email.length === 0 ? ["The sender's email address, from the top of the email"] : []),
    ...(url.length === 0 ? ["The full address of any link or button"] : []),
    "What they ask for next. Add it if they mention money, an OTP or documents",
  ];
  return decide(stages.map((texts) => texts.join("\n")), hits, [], "More of the message, or the full conversation", lookFor);
}
