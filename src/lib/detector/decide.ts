/** Combines the model and the rules into one of four results. */

import { hostOf, scanIdentifiers } from "./identifiers";
import { isFreeEmail } from "./companies";
import { MODEL_VERSION, THRESHOLDS, scoreText } from "./model";
import { type CampusMatch, type RuleHit, runRules } from "./rules";

export type Result = "SCAM" | "CANT_SAY" | "MIGHT_BE_SCAM" | "GOOD_TO_GO";

export const RESULT_LABELS: Record<Result, string> = {
  SCAM: "Scam detected",
  MIGHT_BE_SCAM: "Might be a scam",
  CANT_SAY: "Can't say yet",
  GOOD_TO_GO: "No scam signs found",
};
export const GOOD_TO_GO_NOTE = "This is not a guarantee. Never pay to get an internship.";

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
  id: RuleHit["id"] | "model_high" | "model_medium";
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

function decide(modelText: string, hits: RuleHit[], missing: string[], shortTextHint: string): CheckResult {
  const scored = scoreText(modelText);
  const tooShort = scored.wordCount < MIN_WORDS;
  const unfamiliar = !tooShort && scored.knownShare < THRESHOLDS.minKnownShare;
  const readable = !tooShort && !unfamiliar;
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

export function checkPost(post: PostInput, campusMatches: CampusMatch[] = []): CheckResult {
  const text = `${post.role}\n${post.description}`;
  const hits = runRules({ texts: [text, post.feeReason ?? ""], post, campusMatches });
  const missing = missingDetails(post);
  const hint = "A longer description of the work, the team and how students are selected";
  const check = decide(text, hits, missing, hint);
  // An empty description is already listed on its own.
  return isBlank(post.description) ? { ...check, missing: check.missing.filter((item) => item !== hint) } : check;
}

/** Checks a pasted message, or a conversation with the oldest message first. */
export function checkMessages(messages: string[], campusMatches: CampusMatch[] = []): CheckResult {
  return decide(messages.join("\n"), runRules({ texts: messages, campusMatches }), [], "More of the message, or the full conversation");
}
