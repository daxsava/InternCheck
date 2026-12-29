import { describe, expect, it } from "vitest";
import { type ReadLine, type ReadWord, findMessageArea, toText, within } from "./ocr-layout";

/** Lays words out left to right, about as wide as they would be on a screen. */
function line(text: string, x: number, y: number, confidence = 95): ReadLine {
  let at = x;
  return text.split(" ").map((word): ReadWord => {
    const bbox = { x0: at, y0: y, x1: at + word.length * 10, y1: y + 20 };
    at = bbox.x1 + 8;
    return { text: word, confidence, bbox };
  });
}

const MESSAGE = ["Dear student, we are pleased to share this internship", "Stipend: 8,000 per month for three months of work", "Please apply before the last date on our website"];
// A mail app: the sidebar label and the message come back as one line, as the reader really does.
const SCREEN: ReadLine[] = [
  line("Delete Archive", 500, 40),
  ...MESSAGE.map((text, i) => [...line(["Inbox", "Starred", "Sent"][i]!, 40, 120 + i * 40), ...line(text, 520, 120 + i * 40)]),
  line("Wm ~ ae", 30, 260, 20),
  line("Reply Forward", 440, 420),
];

describe("findMessageArea", () => {
  it("finds the message beside a sidebar", () => {
    const area = findMessageArea(SCREEN, 1400, 800)!;
    const text = toText(within(SCREEN, area));
    expect(text).toBe(MESSAGE.join("\n"));
  });

  it("includes chat bubbles from both sides", () => {
    const chat = [line("Hello sir, is this internship still open for us", 40, 100), line("Yes, please pay the registration fee by today", 260, 220), line("Okay, where should I send the money for it", 40, 340)];
    expect(toText(within(chat, findMessageArea(chat, 900, 600)!)).split("\n").filter(Boolean)).toHaveLength(3);
  });

  it("includes a greeting that stands apart", () => {
    const letter = [line("Dear Candidate,", 40, 20), ...MESSAGE.map((text, i) => line(text, 40, 160 + i * 40))];
    expect(toText(within(letter, findMessageArea(letter, 900, 600)!))).toContain("Dear Candidate,");
  });

  it("ignores a stray mark above the message", () => {
    const lines = [line("4", 45, 60), ...MESSAGE.map((text, i) => line(text, 40, 160 + i * 40))];
    expect(findMessageArea(lines, 900, 600)!.y0).toBeGreaterThan(80);
  });

  it("gives up when there is no clear text", () => {
    expect(findMessageArea([line("ok", 10, 10)], 500, 500)).toBeNull();
    expect(findMessageArea([], 500, 500)).toBeNull();
  });
});

describe("toText", () => {
  const unsure = (before: string, amount: string, after: string): ReadLine => {
    const words = line(`${before} ${amount} ${after}`, 0, 0);
    return words.map((word) => (word.text === amount ? { ...word, confidence: 13 } : word));
  };

  it("keeps an amount the reader was unsure of, with its rupee sign", () => {
    expect(toText([unsure("Stipend:", "40,000", "per month")])).toBe("Stipend: ₹40,000 per month");
    expect(toText([unsure("Pay", "999", "registration fee")])).toBe("Pay ₹999 registration fee");
  });

  it("does not add a rupee sign to other numbers", () => {
    expect(toText([unsure("Batch", "2027", "students")])).toBe("Batch 2027 students");
    expect(toText([line("Pay 999 today", 0, 0)])).toBe("Pay 999 today");
  });

  it("drops emoji remains, buttons and guesses, but keeps list numbers", () => {
    expect(toText([line("“7 Next step: book your interview", 0, 0), line("Forward", 0, 40), line("Wm ae", 0, 80, 20)])).toBe("Next step: book your interview");
    expect(toText([line("1. Send your resume", 0, 0)])).toBe("1. Send your resume");
  });

  it("keeps a blank line between paragraphs", () => {
    expect(toText([line("One line here", 0, 0), line("Two lines here", 0, 40), line("New paragraph here", 0, 140)])).toBe("One line here\nTwo lines here\n\nNew paragraph here");
  });
});
