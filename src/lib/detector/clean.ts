/** Text cleaning and tokenising. ml/clean.py must do exactly the same. */

import config from "./patterns.json";

const REPLACEMENTS = (config.replacements as [string, string][]).map(([pattern, value]) => [new RegExp(pattern, "g"), value] as const);
const TOKEN = new RegExp(config.token, "g");

export function clean(text: string): string {
  const lowered = text.normalize("NFKC").toLowerCase();
  return REPLACEMENTS.reduce((result, [pattern, value]) => result.replace(pattern, value), lowered).trim();
}

export function words(cleaned: string): string[] {
  return cleaned.match(TOKEN) ?? [];
}

/** Single words followed by neighbouring pairs. */
export function terms(wordList: string[]): string[] {
  return [...wordList, ...wordList.slice(1).map((word, i) => `${wordList[i]} ${word}`)];
}
