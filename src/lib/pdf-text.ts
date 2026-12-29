/** Turns what pdf.js finds on a page into text, one line per line on the page. */

export interface PdfPiece {
  str: string;
  hasEOL: boolean;
  /** Distance from the bottom of the page. */
  y: number;
  height: number;
}

/** Fewer letters than this on a page means it is most likely a scan. */
const FEWEST_LETTERS = 40;

export const looksScanned = (text: string) => (text.match(/[\p{L}\p{N}]/gu)?.length ?? 0) < FEWEST_LETTERS;

export function linesToText(pieces: PdfPiece[]): string {
  const lines: { text: string; y: number; height: number }[] = [];
  let line: PdfPiece[] = [];
  const finish = () => {
    const text = line.map(({ str }) => str).join("").replace(/\s+/g, " ").trim();
    const drawn = line.filter(({ str }) => str.trim());
    if (text) lines.push({ text, y: drawn[0]!.y, height: Math.max(...drawn.map(({ height }) => height)) });
    line = [];
  };
  for (const piece of pieces) {
    line.push(piece);
    if (piece.hasEOL) finish();
  }
  finish();
  return lines
    .map(({ text, y, height }, i) => {
      const previous = lines[i - 1];
      // A wide gap, or a jump back up to a new column, starts a new paragraph.
      const apart = previous && (previous.y - y > Math.max(height, previous.height) * 2 || y > previous.y + height);
      return `${i === 0 ? "" : apart ? "\n\n" : "\n"}${text}`;
    })
    .join("");
}

/** A button such as "Click here" hides where it leads, so write out any address the text doesn't show. */
export function withHiddenLinks(text: string, links: (string | undefined)[]): string {
  const shown = text.replace(/\s+/g, "").toLowerCase();
  const hidden = [...new Set(links)].filter((link): link is string => {
    if (!link || !/^(?:https?:\/\/|mailto:)/i.test(link)) return false;
    return !shown.includes(link.replace(/^(?:https?:\/\/|mailto:)/i, "").replace(/\?.*$/, "").replace(/\/$/, "").toLowerCase());
  });
  if (hidden.length === 0) return text;
  return `${text}\n\n${hidden.map((link) => (/^mailto:/i.test(link) ? `Email in the PDF: ${link.slice(7).replace(/\?.*$/, "")}` : `Link in the PDF: ${link}`)).join("\n")}`;
}
