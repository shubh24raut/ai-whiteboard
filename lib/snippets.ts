/** Code that AI adds next to a diagram. */
export type Snippet = {
  title?: string;
  language?: string;
  code: string;
  /** Id of the shape this code belongs to, if any. */
  for?: string;
};

type Box = { x: number; y: number; width: number; height: number };

const MAX_SNIPPETS = 6;
const MAX_LINES = 40;
const GAP = 40;
/** Cards continue in another column once one gets taller than this. */
const COLUMN_HEIGHT = 900;

/** Keeps what can be shown, whatever the model sent. */
export function cleanSnippets(value: unknown): Snippet[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((s) => typeof s?.code === "string")
    .map((s) => ({
      title: typeof s.title === "string" ? s.title.trim() : "",
      language: typeof s.language === "string" ? s.language.trim() : "",
      for: typeof s.for === "string" ? s.for : undefined,
      code: (s.code as string)
        .replace(/\r\n?/g, "\n")
        .replace(/^\s*```.*\n|\n?```\s*$/g, "")
        .replace(/\t/g, "    ")
        .replace(/^\n+|\s+$/g, "")
        .split("\n")
        .slice(0, MAX_LINES)
        .join("\n"),
    }))
    .filter((s) => s.code)
    .slice(0, MAX_SNIPPETS);
}

/**
 * Where to put the code cards: in columns to the right of the diagram, each
 * level with the shape it belongs to when there is room. The model can't know
 * how large text will be, so its own positions would overlap.
 */
export function placeCards(
  diagram: Box[],
  cards: { width: number; height: number; beside?: Box }[],
  origin: { x: number; y: number },
): { x: number; y: number }[] {
  const top = diagram.length ? Math.min(...diagram.map((b) => b.y)) : origin.y;
  let x = diagram.length
    ? Math.max(...diagram.map((b) => b.x + b.width)) + GAP * 2
    : origin.x;
  let y = top;
  let columnWidth = 0;

  return cards.map(({ width, height, beside }) => {
    if (y > top && y + height > top + COLUMN_HEIGHT) {
      x += columnWidth + GAP;
      y = top;
      columnWidth = 0;
    }
    if (beside) y = Math.max(y, beside.y);
    const spot = { x, y };
    y += height + GAP;
    columnWidth = Math.max(columnWidth, width);
    return spot;
  });
}
