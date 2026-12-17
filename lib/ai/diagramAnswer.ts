import type { Job } from "@/lib/ai/models";
import type { JsonSchema } from "@/lib/ai/types";
import type { DiagramResult } from "@/lib/diagram";
import { cleanSnippets } from "@/lib/snippets";

const string: JsonSchema = { type: "string" };
const number: JsonSchema = { type: "number" };
const oneOf = (...values: string[]): JsonSchema => ({
  type: "string",
  enum: values,
});
const listOf = (
  properties: Record<string, JsonSchema>,
  required: string[],
): JsonSchema => ({
  type: "array",
  items: { type: "object", properties, required },
});

/**
 * The shape of a diagram answer. Models write the fields in this order.
 *  - elements    = the shapes / text nodes (Excalidraw-style skeletons)
 *  - connections = the edges between nodes, referenced by node id
 *  - snippets    = code to show beside the drawing, placed by lib/snippets.ts
 * Keep the element fields in sync with what lib/diagram.ts understands.
 */
export const DIAGRAM_SCHEMA: JsonSchema = {
  type: "object",
  properties: {
    title: string,
    elements: listOf(
      {
        id: string,
        type: oneOf("rectangle", "ellipse", "diamond", "text"),
        text: string,
        x: number,
        y: number,
        width: number,
        height: number,
        fontSize: number,
        fontFamily: number,
        backgroundColor: string,
        strokeColor: string,
        strokeWidth: number,
        strokeStyle: oneOf("solid", "dashed", "dotted"),
        fillStyle: oneOf("hachure", "cross-hatch", "solid"),
        roughness: number,
        opacity: number,
      },
      ["id", "type", "text", "x", "y"],
    ),
    connections: listOf(
      { id: string, from: string, to: string, label: string },
      ["id", "from", "to"],
    ),
    // Asked before the snippets, or the model adds some nobody wanted.
    wantsCode: { type: "boolean" },
    snippets: listOf(
      { title: string, language: string, code: string, for: string },
      ["title", "language", "code"],
    ),
  },
  required: ["title", "elements", "connections", "wantsCode", "snippets"],
};

/** Reads an answer. Throws if there's nothing in it to draw. */
export function parseDiagram(text: string, job: Job): DiagramResult {
  // Not every service enforces the schema: allow a code fence around it, and
  // null for a field that was left out.
  const json = text.trim().replace(/^```(?:json)?\s*|\s*```$/g, "");
  const diagram = JSON.parse(json, (_, value) => value ?? undefined) as Partial<
    DiagramResult & { wantsCode: boolean }
  >;
  const codeOnly = job === "code";
  const snippets =
    codeOnly || diagram.wantsCode === true
      ? cleanSnippets(diagram.snippets)
      : [];
  if (codeOnly) {
    if (!snippets.length) throw new Error("The model returned no code");
    // Some add a diagram anyway. The title is all that was asked for.
    const title = diagram.elements?.find((e) => e.type === "text");
    return {
      title: diagram.title,
      elements: title ? [title] : [],
      connections: [],
      snippets,
    };
  }
  const elements = diagram.elements ?? [];
  if (!elements.length && !snippets.length) {
    throw new Error("The model returned no drawable elements");
  }
  return {
    title: diagram.title,
    elements,
    connections: diagram.connections ?? [],
    snippets,
  };
}

type Box = { x: number; y: number; width: number; height: number };

const holds = (outer: Box, inner: Box) =>
  outer.x <= inner.x &&
  outer.y <= inner.y &&
  outer.x + outer.width >= inner.x + inner.width &&
  outer.y + outer.height >= inner.y + inner.height;

/** Overlapping is only wrong when neither shape holds the other. */
function collide(a: Box, b: Box) {
  const across =
    Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > 4;
  const down =
    Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > 4;
  return across && down && !holds(a, b) && !holds(b, a);
}

/** Whether the line between two shapes runs through the middle of a third. */
function crosses(from: Box, to: Box, box: Box) {
  const x = from.x + from.width / 2;
  const y = from.y + from.height / 2;
  const dx = to.x + to.width / 2 - x;
  const dy = to.y + to.height / 2 - y;
  let start = 0;
  let end = 1;
  for (const [at, d, low, size] of [
    [x, dx, box.x, box.width],
    [y, dy, box.y, box.height],
  ]) {
    const near = low + size * 0.15; // touching a corner is fine
    const far = low + size * 0.85;
    if (d === 0) {
      if (at < near || at > far) return false;
      continue;
    }
    start = Math.max(start, Math.min((near - at) / d, (far - at) / d));
    end = Math.min(end, Math.max((near - at) / d, (far - at) / d));
  }
  return start < end;
}

/**
 * How much is wrong with a drawing. 0 means it's fine to show. A slip or two
 * doesn't count: another model would take time and may do no better.
 */
export function diagramProblems(
  { elements, connections = [] }: DiagramResult,
  job: Job,
) {
  if (job === "code") return 0; // the cards are laid out by the app
  const shapes = elements.filter(
    (e) => e.type !== "text" && e.width && e.height,
  ) as unknown as (Box & { id: string; text?: string })[];
  const byId = new Map(shapes.map((s) => [s.id, s]));
  const texts = elements.filter((e) => e.type === "text");

  let collisions = 0;
  shapes.forEach((a, i) => {
    for (const b of shapes.slice(i + 1)) if (collide(a, b)) collisions += 1;
  });
  let problems = collisions > Math.max(2, shapes.length * 0.2) ? collisions : 0;

  if (job === "diagram") {
    const ids = new Set(elements.map((e) => e.id));
    const loose = connections.filter(
      (c) => !ids.has(c.from) || !ids.has(c.to),
    ).length;
    if (loose > connections.length / 2) problems += loose;
    if (shapes.length > 2 && connections.length === 0) problems += 20;

    // A connected shape that says nothing, on it or inside it.
    const blank = new Set(
      connections
        .flatMap((c) => [byId.get(c.from), byId.get(c.to)])
        .filter(
          (shape) =>
            shape &&
            !shape.text?.trim() &&
            !texts.some((t) =>
              holds(shape, { x: t.x, y: t.y, width: 0, height: 0 }),
            ),
        ),
    ).size;
    if (blank > 1) problems += blank * 3;

    let through = 0;
    for (const { from, to } of connections) {
      const a = byId.get(from);
      const b = byId.get(to);
      if (!a || !b) continue;
      for (const box of shapes) {
        if (box === a || box === b || holds(box, a) || holds(box, b)) continue;
        if (crosses(a, b, box)) through += 1;
      }
    }
    if (through > Math.max(2, connections.length * 0.2)) problems += through;
  }
  return problems;
}
