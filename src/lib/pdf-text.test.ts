import { describe, expect, it } from "vitest";
import { checkMessages } from "./detector/decide";
import { linesToText, looksScanned, withHiddenLinks } from "./pdf-text";

const line = (str: string, y: number, height = 12) => ({ str, y, height, hasEOL: true });

describe("reading a PDF page", () => {
  it("joins the pieces of a line and keeps lines and paragraphs apart", () => {
    const pieces = [{ str: "Dear", y: 700, height: 12, hasEOL: false }, { str: " ", y: 700, height: 0, hasEOL: false }, line("student,", 700), line("You are selected.", 686), line("Pay ₹2,000 today.", 640)];
    expect(linesToText(pieces)).toBe("Dear student,\nYou are selected.\n\nPay ₹2,000 today.");
  });
  it("copes with a page that has no text", () => {
    expect(linesToText([])).toBe("");
    expect(linesToText([{ str: "", y: 0, height: 0, hasEOL: true }])).toBe("");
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
