import { expect, it } from "vitest";
import { chatSteps, questions } from "./examples";

it("shows the example chat turning into a scam", () => {
  expect(chatSteps.map(({ result }) => result)).toEqual(["GOOD_TO_GO", "GOOD_TO_GO", "MIGHT_BE_SCAM", "SCAM"]);
});

it("only highlights words that are in the message", () => {
  for (const { text, marks } of chatSteps) for (const mark of marks) expect(text).toContain(mark);
});

it("has both scams and a genuine message in the game", () => {
  expect(questions.map(({ result }) => result)).toEqual(["SCAM", "GOOD_TO_GO", "SCAM", "SCAM"]);
});
