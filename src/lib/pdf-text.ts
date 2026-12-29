/** Turns what pdf.js finds on a page into text, one line per line on the page. */

export interface PdfPiece {
  str: string;
  hasEOL: boolean;
  /** Distance from the left of the page. */
  x: number;
  /** Distance from the bottom of the page. */
  y: number;
  width: number;
  height: number;
}

/** Fewer letters than this on a page means it is most likely a scan. */
const FEWEST_LETTERS = 40;

export const looksScanned = (text: string) => (text.match(/[\p{L}\p{N}]/gu)?.length ?? 0) < FEWEST_LETTERS;

/** Longest piece that can be a value filled into a line, such as an amount or a name. */
const LONGEST_FILLED_IN = 30;

const isDrawn = ({ str }: PdfPiece) => str.trim() !== "";
const textOf = (line: PdfPiece[]) => line.map(({ str }) => str).join("").replace(/\s+/g, " ").trim();

/** Letters made from a template often store the amount or name apart from its line, so put it back in its gap. */
function putBack(filledIn: PdfPiece[], lines: PdfPiece[][]): boolean {
  const drawn = filledIn.filter(isDrawn);
  const first = drawn[0]!;
  const last = drawn.at(-1)!;
  const text = textOf(filledIn);
  if (text.length > LONGEST_FILLED_IN) return false;
  for (const line of lines) {
    const others = line.filter(isDrawn);
    if (!others.some(({ y }) => Math.abs(y - first.y) < first.height * 0.3)) continue;
    const before = others.filter(({ x }) => x < first.x).at(-1);
    if (!before || first.x - (before.x + before.width) > first.height * 1.2) continue;
    if (others.some(({ x, width }) => x < last.x + last.width - 1 && x + width > first.x + 1)) continue;
    line.splice(line.indexOf(before) + 1, 0, { ...first, str: ` ${text} `, width: last.x + last.width - first.x });
    return true;
  }
  return false;
}

export function linesToText(pieces: PdfPiece[]): string {
  const lines: PdfPiece[][] = [];
  let line: PdfPiece[] = [];
  const finish = () => {
    if (line.some(isDrawn) && !putBack(line, lines)) lines.push(line);
    line = [];
  };
  for (const piece of pieces) {
    const previous = line.filter(isDrawn).at(-1);
    // Not every new line is marked as one.
    if (previous && isDrawn(piece) && Math.abs(previous.y - piece.y) > Math.max(previous.height, piece.height) * 0.6) finish();
    line.push(piece);
    if (piece.hasEOL) finish();
  }
  finish();
  return lines
    .map((pieces) => ({ text: textOf(pieces), y: pieces.find(isDrawn)!.y, height: Math.max(...pieces.filter(isDrawn).map(({ height }) => height)) }))
    .map(({ text, y, height }, i, all) => {
      const previous = all[i - 1];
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
