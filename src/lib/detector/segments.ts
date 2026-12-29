/** Splits text into short clauses, and decides whether a phrase inside one is negated. */

import { normaliseUnicode, scanIdentifiers } from "./identifiers";

export interface Segment {
  text: string;
  /** The clause after this one in the same message, or "". */
  next: string;
  /** True for the rest of a denied list: "no registration fee, deposit or training charge". */
  denied: boolean;
  message: number;
  index: number;
}

const ZERO_MONEY = /(?:₹|\brs\.?|\binr)\s*0(?![\d,]*[1-9])(?:\.0+)?(?:\/-)?/gi;
export const MONEY =
  /(?:(?:₹|\brs\.?|\binr|\brupees)\s*\d[\d,]*(?:\.\d+)?(?:\s*(?:k|lakhs?|lacs?|lpa|crores?|cr)\b)?(?:\s*\/-)?|[$€£]\s*\d[\d,]*(?:\.\d+)?k?|\b\d[\d,]*(?:\.\d+)?\s*(?:rupees?|rupaye|rupay|rs\b|inr\b|lakhs?|lacs?|lpa|k\b|\/-))/gi;

const DENIES_FEE = /\b(?:no|not|never|don't|dont|doesn't|without|zero)\b.*\b(?:fees?|charges?|deposit|registration|training|money|pay|payment)\b/;
const NEW_STATEMENT = /\b(?:pay|send|transfer|buy|submit|share|tokmoney|tokupi|is|are|applies|apply|required|mandatory|compulsory|needed|only|just|must|will|you|bharo|bhejo|jama)\b/;

export function toSegments(texts: string[]): Segment[] {
  const segments: Segment[] = [];
  texts.forEach((raw, message) => {
    // A line that starts in lowercase continues the previous one (common in screenshots).
    // So does a line after one that ends mid-phrase, such as "send the".
    const joined = normaliseUnicode(raw)
      .replace(/([^.!?:;\n])\n(?=[a-z])/g, "$1 ")
      .replace(/\b(the|a|an|your|our|any|no|not|to|for|of|and|or)[ \t]*\n/gi, "$1 ");
    const parts = scanIdentifiers(joined)
      .tokenised.replace(ZERO_MONEY, " zero ")
      .replace(MONEY, " tokmoney ")
      .replace(/tokmoney\s*(?:-\s*(?:tokmoney|\d[\d,]*k?)|to\s+tokmoney)/g, "tokmoney")
      .toLowerCase()
      .split(/([.!?;,\n|•।]+|\s-\s|\b(?:but|however|lekin|magar)\b)/);
    const clauses: { text: string; afterComma: boolean }[] = [];
    for (let i = 0; i < parts.length; i += 2) {
      const text = (parts[i] ?? "").replace(/[*_~"()[\]]/g, " ").replace(/\s+/g, " ").trim();
      if (text) clauses.push({ text, afterComma: parts[i - 1] === "," });
    }
    let denied = false;
    clauses.forEach(({ text, afterComma }, index) => {
      const previous = clauses[index - 1]?.text ?? "";
      denied = afterComma && (denied || DENIES_FEE.test(previous)) && !NEW_STATEMENT.test(text);
      segments.push({ text, next: clauses[index + 1]?.text ?? "", denied, message, index });
    });
  });
  return segments;
}

const VERB_NEGATION =
  /\b(?:never|not|don't|dont|doesn't|doesnt|didn't|won't|wont|cannot|can't|cant|isn't|aren't|without|nor|neither|free of|free from|no need to|nobody|bina)\b/g;
const NOUN_NEGATION = /\b(?:no|zero|nil|koi)\b/g;

/** After these words an earlier "no" or "not" is about something else: "no experience needed, pay ...". */
const ENDS_NEGATION =
  /\b(?:worry|miss|wait|delay|hesitate|forget|late|ignore|lose|only|just|needed|required|necessary|experience|refundable|so|then|and pay|because|until|before)\b/;

/** "If you do not pay the fee" and "without paying you cannot join" are still demands. */
const CONDITIONAL_DEMAND =
  /\b(?:if|unless|agar)\b.*\b(?:not|don't|dont|fail)\b|\bwithout\b.*\b(?:cannot|can't|cant|won't|not be|no offer|no joining|cancel\w*|reject\w*)\b|\b(?:nahi|nahin|nhi)\s+(?:\w+\s+)?(?:to|toh)\b/;

const lastMatch = (pattern: RegExp, text: string) => [...text.matchAll(pattern)].at(-1);

export function isNegated(segment: Segment, start: number, end: number): boolean {
  const before = segment.text.slice(0, start);
  const after = segment.text.slice(end);
  if (segment.denied) return true;
  if (CONDITIONAL_DEMAND.test(`${segment.text} ${segment.next}`)) return false;

  // Hinglish puts the negation inside the phrase: "paisa mat bhejo".
  if (/\b(?:nahi|nahin|nhi|mat)\b/.test(segment.text.slice(start, end))) return true;

  // "Report anyone who asks for a fee" is advice, not a request.
  if (/\b(?:anyone|someone|anybody|those|people|recruiters?|if any\w*)\s+(?:who|that|asks?|asking|demands?|claim\w*)\b/.test(before)) return true;

  for (const [pattern, reach] of [[VERB_NEGATION, 8], [NOUN_NEGATION, 5]] as const) {
    const match = lastMatch(pattern, before);
    if (!match) continue;
    const between = before.slice(match.index + match[0].length).trim();
    const words = between ? between.split(" ").length : 0;
    const blocked = ENDS_NEGATION.test(between) || (pattern === NOUN_NEGATION && /\b(?:pay|send|transfer|deposit)\b/.test(between));
    if (words <= reach && !blocked) return true;
  }

  return (
    /^\s*(?:(?:is|are|was|were|will be|has been|ever)\s+)?(?:not|never)\s+(?:be\s+)?(?:required|charged|needed|applicable|collected|taken|asked|payable|involved|there|necessary)\b/.test(after) ||
    /^\s*[:=-]?\s*(?:is\s+|are\s+)?(?:none|nil|zero|0|free|n\/a|waived|not applicable)\b/.test(after) ||
    /^(?:\s+\S+){0,2}\s+(?:nahi|nahin|nhi|mat)\b/.test(after)
  );
}
