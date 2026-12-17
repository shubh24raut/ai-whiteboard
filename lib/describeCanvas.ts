import { listToLine } from "@/lib/boardLists";

type Shape = {
  id: string;
  type: string;
  x: number;
  y: number;
  width: number;
  height: number;
  text?: string;
  originalText?: string;
  containerId?: string | null;
  points?: [number, number][];
  startBinding?: { elementId: string } | null;
  endBinding?: { elementId: string } | null;
  isDeleted?: boolean;
  /** Set on the code cards from lib/diagram.ts. */
  customData?: { code?: boolean } | null;
};

const MAX_LENGTH = 12_000;
/** How far an arrow may end from a shape and still count as pointing at it. */
const REACH = 24;

/**
 * Turns a saved canvas into plain text the AI can read: labels, then which
 * label each arrow connects. Returns null when nothing on it has text.
 */
export function describeCanvas(elements: unknown[]): string | null {
  const shapes = (elements as Shape[]).filter((e) => e && !e.isDeleted);

  // Text inside a shape or on an arrow is its own element pointing at it.
  const labels = new Map<string, string>();
  const code: string[] = [];
  for (const e of shapes) {
    if (e.type !== "text") continue;
    if (e.customData?.code) {
      code.push(e.originalText ?? e.text ?? "");
      continue;
    }
    const text = listToLine(e.originalText ?? e.text ?? "");
    if (text) labels.set(e.containerId ?? e.id, text);
  }
  if (labels.size === 0 && code.length === 0) return null;

  const isLine = (e: Shape) => e.type === "arrow" || e.type === "line";
  const nodes = shapes
    .filter((e) => !isLine(e) && labels.has(e.id))
    .sort((a, b) => a.y - b.y || a.x - b.x);

  // AI-drawn arrows aren't attached to shapes, so fall back to the smallest
  // labelled shape at the arrow's tip.
  const shapeAt = (x: number, y: number) =>
    nodes
      .filter(
        (n) =>
          x >= n.x - REACH &&
          x <= n.x + n.width + REACH &&
          y >= n.y - REACH &&
          y <= n.y + n.height + REACH,
      )
      .sort((a, b) => a.width * a.height - b.width * b.height)[0]?.id;

  const links: string[] = [];
  for (const e of shapes) {
    if (e.type !== "arrow" || !e.points?.length) continue;
    const [sx, sy] = e.points[0];
    const [ex, ey] = e.points[e.points.length - 1];
    const from = labels.get(
      e.startBinding?.elementId ?? shapeAt(e.x + sx, e.y + sy) ?? "",
    );
    const to = labels.get(
      e.endBinding?.elementId ?? shapeAt(e.x + ex, e.y + ey) ?? "",
    );
    if (!from || !to) continue;
    const label = labels.get(e.id);
    links.push(`- ${from} -> ${to}${label ? ` (${label})` : ""}`);
  }

  const items = nodes.map((n) =>
    n.type === "text"
      ? `- ${labels.get(n.id)}`
      : `- ${labels.get(n.id)} [${n.type}]`,
  );

  const text = [
    items.length && `Labels, top to bottom:\n${items.join("\n")}`,
    links.length && `Connections:\n${links.join("\n")}`,
    code.length && `Code:\n${code.join("\n\n")}`,
  ]
    .filter(Boolean)
    .join("\n\n");
  return text ? text.slice(0, MAX_LENGTH) : null;
}
