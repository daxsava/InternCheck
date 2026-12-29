/** Scores text with the model trained by ml/train.py. */

import { clean, terms, words } from "./clean";
import model from "./model.json";

const INDEX = new Map(model.terms.map((term, i) => [term, i]));
const NEUTRAL = new Set(model.neutralWords);

export const MODEL_VERSION = model.version;
export const THRESHOLDS = model.thresholds;

/** Too common to explain anything to a student. */
const DULL = new Set(
  "a an and are as at be by for from has have in into is it its of on or other our that the their them they this to us was we were will with you your can must also all any more who what when no not if so".split(" "),
);

export interface ModelScore {
  /** 0 to 1. Shown to students as a risk score, never as a probability. */
  score: number;
  wordCount: number;
  /** Share of words the model has seen before, 0 to 1. */
  knownShare: number;
  /** Words that raised the score most, strongest first. */
  topWords: string[];
}

export function scoreText(text: string): ModelScore {
  const wordList = words(clean(text));
  const counts = new Map<number, number>();
  for (const term of terms(wordList)) {
    const index = INDEX.get(term);
    if (index !== undefined) counts.set(index, (counts.get(index) ?? 0) + 1);
  }

  const values = [...counts].map(([index, count]) => ({ index, value: (1 + Math.log(count)) * model.idf[index]! }));
  const norm = Math.sqrt(values.reduce((sum, { value }) => sum + value * value, 0)) || 1;
  const pushes = values.map(({ index, value }) => ({ term: model.terms[index]!, push: (value / norm) * model.weights[index]! }));
  const total = pushes.reduce((sum, { push }) => sum + push, model.intercept);

  const topWords = pushes
    .filter(({ term, push }) => push > 0.05 && !/\btok[a-z]+/.test(term) && !term.split(" ").every((word) => DULL.has(word)))
    .sort((a, b) => b.push - a.push)
    .slice(0, 5)
    .map(({ term }) => term);

  const known = wordList.filter((word) => INDEX.has(word) || NEUTRAL.has(word)).length;
  return { score: 1 / (1 + Math.exp(-total)), wordCount: wordList.length, knownShare: wordList.length ? known / wordList.length : 0, topWords };
}
