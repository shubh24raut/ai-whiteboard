// Shape returned by POST /api/ai/generate.
type AiElement = {
  id: string;
  type: string;
  x: number;
  y: number;
  text?: string;
  [key: string]: unknown;
};
type AiConnection = { id: string; from: string; to: string; label?: string };
export type DiagramResult = {
  title?: string;
  elements: AiElement[];
  connections?: AiConnection[];
};

/**
 * Turns an AI diagram into Excalidraw elements placed at `pos`.
 * Browser only: Excalidraw measures text while converting.
 */
export async function toElements(
  result: DiagramResult,
  pos: { x: number; y: number },
) {
  // Excalidraw touches `window` on import, so load it lazily.
  const { convertToExcalidrawElements, exportToCanvas, FONT_FAMILY } =
    await import("@excalidraw/excalidraw");

  // Text is measured in the browser, so its font has to be there first. With no
  // whiteboard open nothing has loaded it yet, and labels would come out too
  // narrow and be cut off. Exporting is the public way to get it loaded.
  const text = [...result.elements, ...(result.connections ?? [])]
    .map((e) => ("text" in e ? e.text : "label" in e ? e.label : "") ?? "")
    .join(" ");
  await exportToCanvas({
    elements: [
      {
        ...{ id: "font", type: "text", x: 0, y: 0, width: 1, height: 1 },
        ...{ text, originalText: text, fontSize: 14 },
        fontFamily: FONT_FAMILY.Excalifont,
      },
    ] as unknown as Parameters<typeof exportToCanvas>[0]["elements"],
    files: null,
    maxWidthOrHeight: 1,
  }).catch((err: unknown) =>
    console.warn("Loading the whiteboard font failed:", err),
  );

  const { x: ox, y: oy } = pos;

  const DEFAULT_W = 160;
  const DEFAULT_H = 60;
  const SHAPE_TYPES = new Set(["rectangle", "ellipse", "diamond"]);
  const num = (v: unknown, d = 0) =>
    Number.isFinite(Number(v)) ? Number(v) : d;
  const hex = (v: unknown, d: string) =>
    typeof v === "string" && /^#?[0-9a-f]{3,8}$/i.test(v.trim()) ? v : d;

  // Build every node from a known-safe whitelist so a malformed field from
  // the model can't crash convertToExcalidrawElements.
  const rawById = new Map<string, AiElement>();
  const nodes = result.elements
    .filter(
      (e) =>
        e &&
        typeof e.id === "string" &&
        (e.type === "text" || SHAPE_TYPES.has(e.type)),
    )
    .map((raw) => {
      rawById.set(raw.id, raw);
      const isText = raw.type === "text";
      const el: Record<string, unknown> = {
        id: raw.id,
        type: raw.type,
        x: ox + num(raw.x),
        y: oy + num(raw.y),
        strokeColor: hex(raw.strokeColor, "#1e1e1e"),
        backgroundColor: hex(raw.backgroundColor, "transparent"),
        fillStyle: "solid",
        roughness: num(raw.roughness, 0),
        opacity: 100,
      };
      if (isText) {
        el.text = String(raw.text ?? "");
        el.fontSize = num(raw.fontSize, 16);
      } else {
        el.width = Math.max(1, num(raw.width, DEFAULT_W));
        el.height = Math.max(1, num(raw.height, DEFAULT_H));
        el.strokeWidth = num(raw.strokeWidth, 1) || 1;
        el.roundness = { type: 3 };
        if (raw.text) el.label = { text: String(raw.text), fontSize: 14 };
      }
      return el;
    });

  const rect = (n: AiElement) => {
    const w = Math.max(1, num(n.width, DEFAULT_W));
    const h = Math.max(1, num(n.height, DEFAULT_H));
    return {
      w,
      h,
      cx: ox + num(n.x) + w / 2,
      cy: oy + num(n.y) + h / 2,
    };
  };

  // point on n's border along the line towards (tx, ty)
  const edgeToward = (n: AiElement, tx: number, ty: number) => {
    const { w, h, cx, cy } = rect(n);
    const dx = tx - cx;
    const dy = ty - cy;
    if (!dx && !dy) return { x: cx, y: cy };
    const s = Math.min(
      dx ? w / 2 / Math.abs(dx) : Infinity,
      dy ? h / 2 / Math.abs(dy) : Infinity,
    );
    return { x: cx + dx * s, y: cy + dy * s };
  };

  // Arrows drawn as plain polylines edge-to-edge (id-bindings make convert
  // recompute and collapse them).
  const arrows = (result.connections ?? [])
    .filter(
      (c) =>
        c &&
        typeof c.id === "string" &&
        c.from !== c.to &&
        rawById.has(c.from) &&
        rawById.has(c.to),
    )
    .map((c) => {
      const A = rawById.get(c.from)!;
      const B = rawById.get(c.to)!;
      const s = edgeToward(A, rect(B).cx, rect(B).cy);
      const e = edgeToward(B, rect(A).cx, rect(A).cy);
      return {
        type: "arrow",
        id: c.id,
        x: s.x,
        y: s.y,
        width: e.x - s.x,
        height: e.y - s.y,
        points: [
          [0, 0],
          [e.x - s.x, e.y - s.y],
        ],
        strokeColor: "#334155",
        strokeWidth: 2,
        roughness: 0,
        ...(c.label ? { label: { text: String(c.label), fontSize: 13 } } : {}),
      };
    });

  type Input = Parameters<typeof convertToExcalidrawElements>[0];
  try {
    return convertToExcalidrawElements([...nodes, ...arrows] as Input);
  } catch {
    // a bad arrow shouldn't lose the whole diagram: retry with nodes only
    return convertToExcalidrawElements(nodes as Input);
  }
}
