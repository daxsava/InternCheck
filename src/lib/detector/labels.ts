/** Names for the four results. Kept apart from the model, so the browser can use them without loading it. */

export type Result = "SCAM" | "CANT_SAY" | "MIGHT_BE_SCAM" | "GOOD_TO_GO";

export const RESULT_LABELS: Record<Result, string> = {
  SCAM: "Scam detected",
  MIGHT_BE_SCAM: "Might be a scam",
  CANT_SAY: "Can't say yet",
  GOOD_TO_GO: "No scam signs found",
};
export const GOOD_TO_GO_NOTE = "This is not a guarantee. Never pay to get an internship.";
