import { describe, expect, it } from "vitest";
import { checkMessages } from "./detector/decide";
import { linesToText, looksScanned, withHiddenLinks } from "./pdf-text";

const line = (str: string, y: number, height = 12) => ({ str, x: 40, y, width: str.length * 6, height, hasEOL: true });

describe("reading a PDF page", () => {
  it("joins the pieces of a line and keeps lines and paragraphs apart", () => {
    const pieces = [{ str: "Dear", x: 40, y: 700, width: 26, height: 12, hasEOL: false }, { str: " ", x: 66, y: 700, width: 3, height: 0, hasEOL: false }, line("student,", 700), line("You are selected.", 686), line("Pay ₹2,000 today.", 640)];
    expect(linesToText(pieces)).toBe("Dear student,\nYou are selected.\n\nPay ₹2,000 today.");
  });
  it("copes with a page that has no text", () => {
    expect(linesToText([])).toBe("");
    expect(linesToText([{ str: "", x: 0, y: 0, width: 0, height: 0, hasEOL: true }])).toBe("");
  });
  it("puts an amount that is stored apart back into its line", () => {
    const at = (str: string, x: number, width: number, y: number, hasEOL = false) => ({ str, x, y, width, height: 15, hasEOL });
    const gap = [at("To confirm, you need to pay", 48, 307, 325), at(" ", 355, 51, 325), at("the internship fees", 406, 112, 325, true), at("online.", 48, 60, 307, true), at("1594/-", 357, 44, 324)];
    expect(linesToText(gap)).toBe("To confirm, you need to pay 1594/- the internship fees\nonline.");
    const end = [at("You are required to pay", 41, 363, 323, true), at("online.", 41, 60, 305), at("Candidate's Sign", 407, 96, 57), at("1594/-", 409, 44, 322)];
    expect(linesToText(end)).toBe("You are required to pay 1594/-\nonline.\n\nCandidate's Sign");
  });
  it("does not mix two columns", () => {
    const at = (str: string, x: number, y: number) => ({ str, x, y, width: 200, height: 10, hasEOL: true });
    expect(linesToText([at("Left one", 40, 700), at("Left two", 40, 688), at("Right one", 264, 700), at("Right two", 264, 688)])).toBe("Left one\nLeft two\n\nRight one\nRight two");
  });
  it("tells a scan from a page of text", () => {
    expect(looksScanned("Page 1 of 2")).toBe(true);
    expect(looksScanned("We are pleased to offer you a marketing internship from 5 January.")).toBe(false);
  });
});

describe("links hidden behind words", () => {
  it("are written out once", () => {
    expect(withHiddenLinks("Click here", ["https://a.example/x", "https://a.example/x", undefined])).toBe("Click here\n\nLink in the PDF: https://a.example/x");
    expect(withHiddenLinks("Contact HR", ["mailto:hr@a.example?subject=Hi"])).toContain("Email in the PDF: hr@a.example");
  });
  it("are left out when the text already shows them, or when they are not web links", () => {
    expect(withHiddenLinks("See https://a.example/x", ["https://a.example/x/"])).toBe("See https://a.example/x");
    expect(withHiddenLinks("Click here", ["javascript:alert(1)", "file:///etc/passwd"])).toBe("Click here");
  });
  it("reach the scam checks", () => {
    const text = withHiddenLinks("Congratulations! Microsoft has selected you for an internship. Complete your joining form here.", ["https://microsoft-joining.example/form"]);
    expect(checkMessages([text]).reasons.map(({ id }) => id)).toContain("imitation_link");
  });
});
