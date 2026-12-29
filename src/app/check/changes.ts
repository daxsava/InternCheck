import type { ShownCheck } from "@/components/check-result";

/** The reasons that were not there before the newest message. */
export function newReasons(before: ShownCheck, now: ShownCheck): string[] {
  const known = new Set(before.reasons.map(({ id, reason }) => (id.startsWith("model_") ? id : reason)));
  return now.reasons.filter(({ id, reason }) => !known.has(id.startsWith("model_") ? id : reason)).map(({ reason }) => reason);
}
