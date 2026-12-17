/**
 * Lists in the whiteboard's text. Excalidraw has none, so a list is plain text
 * whose lines start with one of these markers and a space.
 */
const BULLET = "•";
const EMPTY_BOX = "☐";
const TICKED_BOX = "☑";

const ITEM = /^(\s*)([•☐☑]) /;
const BOX = /[☐☑]/g;

/** Replace `from`–`to` of the text with `insert`; the cursor ends up after it. */
export type TextEdit = { from: number; to: number; insert: string };

const lineStart = (text: string, at: number) =>
  text.lastIndexOf("\n", at - 1) + 1;

/**
 * After a space was typed: turns "- ", "[] " and the like into a marker. On an
 * item that Enter already started, the new marker takes the old one's place.
 */
export function shortcutEdit(text: string, cursor: number): TextEdit | null {
  const start = lineStart(text, cursor);
  const typed = /^(\s*)(?:[•☐☑] )?(-|\*|\[[ xX]?\]) $/.exec(
    text.slice(start, cursor),
  );
  if (!typed) return null;

  const [, indent, shortcut] = typed;
  const marker = !shortcut.startsWith("[")
    ? BULLET
    : /x/i.test(shortcut)
      ? TICKED_BOX
      : EMPTY_BOX;
  // Typed in front of an existing item: change its kind.
  const replaced = /^[•☐☑] /.test(text.slice(cursor)) ? 2 : 0;
  return {
    from: start + indent.length,
    to: cursor + replaced,
    insert: `${marker} `,
  };
}

/** Enter inside a list: the next item, or the end of the list on an empty one. */
export function enterEdit(
  text: string,
  from: number,
  to = from,
): TextEdit | null {
  const start = lineStart(text, from);
  const end = text.indexOf("\n", to);
  const line = text.slice(start, end === -1 ? undefined : end);
  const item = ITEM.exec(line);
  if (!item || from < start + item[0].length) return null;

  if (!line.slice(item[0].length).trim()) {
    return { from: start, to: start + line.length, insert: "" };
  }
  const marker = item[2] === BULLET ? BULLET : EMPTY_BOX;
  return { from, to, insert: `\n${item[1]}${marker} ` };
}

type TextShape = {
  x: number;
  y: number;
  width: number;
  height: number;
  angle: number;
  /** As drawn, with the line breaks that wrapping added. */
  text: string;
  fontSize: number;
  lineHeight: number;
  textAlign: string;
};

/**
 * Which checkbox of a text is at a point on the board: 0 for its first one.
 * `measure` gives the width of a piece of the text.
 */
export function boxAt(
  shape: TextShape,
  point: { x: number; y: number },
  measure: (text: string) => number,
): number | null {
  // Turn the point back instead of the text.
  const cx = shape.x + shape.width / 2;
  const cy = shape.y + shape.height / 2;
  const cos = Math.cos(-shape.angle);
  const sin = Math.sin(-shape.angle);
  const dx = point.x - cx;
  const dy = point.y - cy;
  const x = dx * cos - dy * sin + shape.width / 2;
  const y = dx * sin + dy * cos + shape.height / 2;

  const lines = shape.text.split("\n");
  const row = Math.floor(y / (shape.fontSize * shape.lineHeight));
  const box = /^(\s*)([☐☑])(?=\s|$)/.exec(lines[row] ?? "");
  if (!box) return null;

  const free = shape.width - measure(lines[row]);
  const left =
    (shape.textAlign === "center"
      ? free / 2
      : shape.textAlign === "right"
        ? free
        : 0) + measure(box[1]);
  const slack = shape.fontSize * 0.2; // easier to hit, above all on phones
  if (x < left - slack || x > left + measure(box[2]) + slack) return null;

  return lines.slice(0, row).join("\n").match(BOX)?.length ?? 0;
}

/** Ticks or unticks the given checkbox. Both boxes are equally wide. */
export function toggleBox(text: string, index: number): string {
  let seen = 0;
  return text.replace(BOX, (box) =>
    seen++ !== index ? box : box === EMPTY_BOX ? TICKED_BOX : EMPTY_BOX,
  );
}

/** One line for AI: list items stay apart, and show whether they are done. */
export function listToLine(text: string): string {
  const lines = text
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  const isList = lines.some((line) => ITEM.test(`${line} `));
  return lines
    .join(isList ? "; " : " ")
    .replaceAll(EMPTY_BOX, "[ ]")
    .replaceAll(TICKED_BOX, "[x]");
}
