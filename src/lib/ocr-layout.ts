/** Finds the message in a screenshot, away from menus, sidebars and background pictures. */

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
export interface ReadWord {
  text: string;
  confidence: number;
  bbox: Box;
}
export type ReadLine = ReadWord[];

/** Below this the reader is mostly guessing at icons and pictures. */
const MIN_CONFIDENCE = 55;

/** Buttons and tick boxes that can sit right under or beside a message. */
const IS_BUTTON = /^(?:reply|reply all|forward|reply forward|compose|\p{L})$/iu;

interface Segment extends Box {
  words: ReadWord[];
}

const height = (box: Box) => box.y1 - box.y0;
const around = (boxes: Box[]): Box => ({
  x0: Math.min(...boxes.map((box) => box.x0)),
  y0: Math.min(...boxes.map((box) => box.y0)),
  x1: Math.max(...boxes.map((box) => box.x1)),
  y1: Math.max(...boxes.map((box) => box.y1)),
});
const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor((values.length - 1) / 2)] ?? 0;

const isText = ({ text, confidence }: ReadWord) => confidence >= MIN_CONFIDENCE && /[\p{L}\p{N}]/u.test(text);

/** The reader often joins a sidebar and a message into one line, so split lines at wide gaps. */
function toSegments(lines: ReadLine[]): Segment[] {
  const segments: Segment[] = [];
  for (const line of lines) {
    const words = line.filter(isText).sort((a, b) => a.bbox.x0 - b.bbox.x0);
    if (words.length === 0) continue;
    const size = median(words.map(({ bbox }) => height(bbox)));
    let group: ReadWord[] = [];
    for (const word of words) {
      const last = group.at(-1);
      if (last && word.bbox.x0 - last.bbox.x1 > size * 2) {
        segments.push({ ...around(group.map(({ bbox }) => bbox)), words: group });
        group = [];
      }
      group.push(word);
    }
    segments.push({ ...around(group.map(({ bbox }) => bbox)), words: group });
  }
  return segments.filter(({ words }) => {
    const text = words.map((word) => word.text).join(" ");
    return text.length > 1 && !IS_BUTTON.test(text);
  });
}

/** Lines of one message share an edge or a centre, or sit close together. */
function belongTogether(a: Segment, b: Segment): boolean {
  const size = Math.max(height(a), height(b));
  const gap = Math.max(a.y0, b.y0) - Math.min(a.y1, b.y1);
  const overlap = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
  if (overlap < Math.min(a.x1 - a.x0, b.x1 - b.x0) * 0.5) return false;
  const aligned = Math.abs(a.x0 - b.x0) < size || Math.abs(a.x0 + a.x1 - b.x0 - b.x1) / 2 < size;
  return gap < size * (aligned ? 4.5 : 2);
}

/** Long lines of running words score far higher than menus, which are short labels. */
const amount = (segments: Segment[]) =>
  segments.reduce((sum, { words }) => sum + words.reduce((letters, { text }) => letters + text.length, 0) * Math.min(words.length, 8), 0);

/** The area that holds the message, or null when there is no clear one. */
export function findMessageArea(lines: ReadLine[], width: number, imageHeight: number): Box | null {
  const segments = toSegments(lines);
  const left = [...segments];
  const groups: Segment[][] = [];
  while (left.length > 0) {
    const group = [left.pop()!];
    for (let i = 0; i < group.length; i++) {
      for (let j = left.length - 1; j >= 0; j--) if (belongTogether(group[i]!, left[j]!)) group.push(...left.splice(j, 1));
    }
    groups.push(group);
  }
  groups.sort((a, b) => amount(b) - amount(a));
  const main = groups[0];
  if (!main || amount(main) < 60) return null;

  // A chat has bubbles on both sides, and a long mail has gaps. Add other large groups in the same column.
  const area = around(main);
  const parts = [main];
  for (const group of groups.slice(1)) {
    const box = around(group);
    const overlap = Math.min(box.x1, area.x1) - Math.max(box.x0, area.x0);
    if (overlap < (box.x1 - box.x0) * 0.5) continue;
    // A greeting or sign-off can stand well apart, but it starts at the same edge.
    const size = median(group.map(height));
    const gap = Math.max(box.y0, area.y0) - Math.min(box.y1, area.y1);
    const hasWord = group.some(({ words }) => words.some(({ text }) => /\p{L}{3}/u.test(text)));
    const outlying = hasWord && Math.abs(box.x0 - area.x0) < size && gap < size * 9;
    if (outlying || amount(group) >= amount(main) * 0.15) parts.push(group);
  }
  const all = parts.flat();
  const found = around(all);
  const margin = median(all.map(height));
  // The first reading can miss a line that sticks out, so reach sideways until something else is in the way.
  const beside = segments.filter((other) => !all.includes(other) && other.y1 > found.y0 - margin && other.y0 < found.y1 + margin);
  const reach = margin * 5;
  const leftEdge = Math.max(0, found.x0 - reach, ...beside.filter(({ x1 }) => x1 <= found.x0).map(({ x1 }) => x1 + 2));
  const rightEdge = Math.min(width, found.x1 + reach, ...beside.filter(({ x0 }) => x0 >= found.x1).map(({ x0 }) => x0 - 2));
  return {
    x0: Math.floor(leftEdge),
    y0: Math.max(0, Math.floor(found.y0 - margin * 0.7)),
    x1: Math.ceil(rightEdge),
    y1: Math.min(imageHeight, Math.ceil(found.y1 + margin * 0.7)),
  };
}

/** How much was read, and how surely. Used to pick the better of two readings. */
export const quality = (lines: ReadLine[]) => lines.flat().filter(isText).reduce((sum, { text, confidence }) => sum + text.length * confidence, 0);

/** Only the words inside the area. */
export const within = (lines: ReadLine[], area: Box): ReadLine[] =>
  lines.map((line) => line.filter(({ bbox }) => (bbox.x0 + bbox.x1) / 2 > area.x0 && (bbox.x0 + bbox.x1) / 2 < area.x1 && (bbox.y0 + bbox.y1) / 2 > area.y0 && (bbox.y0 + bbox.y1) / 2 < area.y1));

const NUMBER = /^\d[\d,.]*(?:[-–]\d[\d,.]*)?$/;
const BEFORE_MONEY = /^(?:pay|paying|fee|fees|stipend|salary|deposit|charge|charges|amount|of|to|rs|only)\W*$/i;
const AFTER_MONEY = /^(?:per|lpa|lakhs?|a|\/-|\/?month|registration|refundable|deposit|fee|fees|only|today)\W*$/i;

/**
 * The reader has never seen a rupee sign. It leaves it out and marks the number as a very unsure guess, so
 * put the sign back, but only when the words around it are about money too.
 */
function restoreRupee(words: ReadWord[]): string[] {
  return words.map(({ text, confidence }, i) => {
    const aboutMoney = BEFORE_MONEY.test(words[i - 1]?.text ?? "") || AFTER_MONEY.test(words[i + 1]?.text ?? "");
    return confidence < 35 && NUMBER.test(text) && aboutMoney ? `₹${text}` : text;
  });
}

/** What is left of an emoji at the start of a line, such as "“7". Keeps list numbers such as "1." and "2)". */
const isEmojiRemains = (text: string) => !/\p{L}/u.test(text) && !/^[(\[]?\d+[.):,]?$/.test(text) && !/^[₹$]|\d[\d,.]*\d|^[-–—•*]$/.test(text);
/** The lines as text. Drops junk, keeps numbers, and leaves a blank line between paragraphs. */
export function toText(lines: ReadLine[]): string {
  const rows = lines
    .map((line) => {
      // On a line that is otherwise clear, an unsure word is most likely right.
      const clear = median(line.map(({ confidence }) => confidence)) >= 80;
      const words = line.filter(({ text, confidence }) => /\d/.test(text) || confidence >= (/\p{L}{2}/u.test(text) ? (clear ? 15 : 35) : 75));
      while (words.length > 1 && isEmojiRemains(words[0]!.text)) words.shift();
      const text = restoreRupee(words).join(" ").trim();
      return { text, sure: words.some(isText) && !IS_BUTTON.test(text), box: around(words.map(({ bbox }) => bbox)) };
    })
    .filter(({ sure }) => sure);
  const size = median(rows.map(({ box }) => height(box)));
  const usual = median(rows.slice(1).map((row, i) => row.box.y0 - rows[i]!.box.y0).filter((pitch) => pitch > 0));
  return rows
    .map((row, i) => {
      const previous = rows[i - 1];
      const apart = previous && row.box.y0 - previous.box.y0 > Math.max(usual * 1.5, size * 2);
      return (apart ? "\n" : "") + row.text;
    })
    .join("\n")
    .trim();
}
