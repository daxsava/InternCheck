import { expect, it } from "vitest";
import { checkMessages } from "../../lib/detector/decide";
import { newReasons } from "./changes";

it("names what a later message added, and nothing else", () => {
  const hello = "Hello, your interview is on Monday at 11 am with our design lead.";
  const first = checkMessages([hello]);
  const offer = checkMessages([hello, "You are selected, offer letter attached."]);
  const paid = checkMessages([hello, "You are selected, offer letter attached.", "Pay ₹2,000 refundable laptop deposit"]);
  expect(newReasons(first, offer)).toEqual([]);
  expect(newReasons(offer, paid).join(" ")).toMatch(/laptop/);
  expect(newReasons(offer, paid).join(" ")).toMatch(/offer letter and then asks for money/);
  expect(newReasons(paid, paid)).toEqual([]);
});
