/**
 * Small hand-drawn diagrams for the pages people see before they sign in.
 * Excalidraw would add megabytes to them, so this draws the same look in SVG.
 */

export type Tone = "blue" | "green" | "amber" | "red";

export type InkNode = {
  id: string;
  shape: "box" | "ellipse" | "diamond";
  /** Lines are split by "\n". */
  label: string;
  tone: Tone;
  /** Centre and size. */
  x: number;
  y: number;
  w: number;
  h: number;
};
export type InkEdge = { from: string; to: string; label?: string };
export type InkCode = {
  code: string[];
  x: number;
  y: number;
  w: number;
  h: number;
};
/** Drawn in this order. */
export type InkItem = InkNode | InkEdge | InkCode;

export type InkScene = {
  width: number;
  height: number;
  items: InkItem[];
};

/** When each item starts, counted from the first one. */
export const ITEM_MS = 400;

type Point = { x: number; y: number };
const fixed = (n: number) => Number(n.toFixed(1));

/** The same seed always wobbles the same way, so server and browser agree. */
function wobbler(seed: string) {
  let state = [...seed].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
  return (by: number) => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return (state / 2 ** 32 - 0.5) * 2 * by;
  };
}

/** The outline of a shape, as if drawn by hand. `pass` gives another try. */
export function outline(node: InkNode, pass: number) {
  const by = wobbler(`${node.id}${pass}`);
  const at = (x: number, y: number) =>
    `${fixed(node.x + x + by(1.3))} ${fixed(node.y + y + by(1.3))}`;
  const w = node.w / 2;
  const h = node.h / 2;

  if (node.shape === "ellipse") {
    const k = 0.5523;
    return (
      `M${at(-w, 0)} C${at(-w, -h * k)} ${at(-w * k, -h)} ${at(0, -h)} ` +
      `S${at(w, -h * k)} ${at(w, 0)} S${at(w * k, h)} ${at(0, h)} ` +
      `S${at(-w, h * k)} ${at(-w + 1, -2)}`
    );
  }
  const r = node.shape === "diamond" ? 0.12 : 12;
  if (node.shape === "diamond") {
    const near = 1 - r;
    return (
      `M${at(-w * near, -h * r)} L${at(-w * r, -h * near)} Q${at(0, -h)} ${at(w * r, -h * near)} ` +
      `L${at(w * near, -h * r)} Q${at(w, 0)} ${at(w * near, h * r)} ` +
      `L${at(w * r, h * near)} Q${at(0, h)} ${at(-w * r, h * near)} ` +
      `L${at(-w * near, h * r)} Q${at(-w, 0)} ${at(-w * near, -h * r)}`
    );
  }
  return (
    `M${at(-w + r, -h)} L${at(w - r, -h)} Q${at(w, -h)} ${at(w, -h + r)} ` +
    `L${at(w, h - r)} Q${at(w, h)} ${at(w - r, h)} ` +
    `L${at(-w + r, h)} Q${at(-w, h)} ${at(-w, h - r)} ` +
    `L${at(-w, -h + r)} Q${at(-w, -h)} ${at(-w + r, -h)}`
  );
}

/** Where the line from a node's centre to `to` leaves the node, plus a gap. */
function border(node: InkNode, to: Point, gap: number): Point {
  const dx = to.x - node.x;
  const dy = to.y - node.y;
  const across = Math.abs(dx) / (node.w / 2);
  const down = Math.abs(dy) / (node.h / 2);
  const reach =
    node.shape === "box"
      ? Math.max(across, down)
      : node.shape === "diamond"
        ? across + down
        : Math.hypot(across, down);
  const s = 1 / reach + gap / Math.hypot(dx, dy);
  return { x: node.x + dx * s, y: node.y + dy * s };
}

/** An arrow between two nodes: the line, its head and where a label goes. */
export function arrow(a: InkNode, b: InkNode) {
  const by = wobbler(a.id + b.id);
  const start = border(a, b, 5);
  const end = border(b, a, 6);
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  // Short arrows bend less, or their heads would point the wrong way.
  const sway = Math.min(4, Math.hypot(dx, dy) / 14);
  const bend = {
    x: (start.x + end.x) / 2 + by(sway),
    y: (start.y + end.y) / 2 + by(sway),
  };
  // A label would cover a flat arrow, so it goes above.
  const lift = Math.abs(dy) < Math.abs(dx) / 4 ? 19 : 0;
  const angle = Math.atan2(end.y - bend.y, end.x - bend.x);
  const wing = (turn: number) =>
    `${fixed(end.x - 12 * Math.cos(angle + turn))} ${fixed(end.y - 12 * Math.sin(angle + turn))}`;
  const tip = `${fixed(end.x)} ${fixed(end.y)}`;
  return {
    line: `M${fixed(start.x)} ${fixed(start.y)} Q${fixed(bend.x)} ${fixed(bend.y)} ${tip}`,
    head: `M${wing(0.42)} L${tip} L${wing(-0.42)}`,
    label: { x: fixed(bend.x), y: fixed(bend.y - lift) },
  };
}

/** What to call an item while it's being drawn, if it has a name. */
export function nameOf(item: InkItem) {
  if ("shape" in item) return item.label.replace("\n", " ");
  return "code" in item ? "the code" : null;
}
