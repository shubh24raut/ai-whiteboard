import { cleanSnippets, placeCards, type Snippet } from "@/lib/snippets";
import { readableOn } from "@/lib/readableOn";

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
  snippets?: Snippet[];
};

type Excalidraw = typeof import("@excalidraw/excalidraw");
type Elements = ReturnType<Excalidraw["convertToExcalidrawElements"]>;
type Input = Parameters<Excalidraw["convertToExcalidrawElements"]>[0];

const CARD_PADDING = 16;

/** Cards with the code, beside the diagram they belong to. */
function toCards(
  snippets: Snippet[],
  diagram: Elements,
  shapes: Map<string, { x: number; y: number; width: number; height: number }>,
  pos: { x: number; y: number },
  { convertToExcalidrawElements, FONT_FAMILY }: Excalidraw,
) {
  const cards = snippets.map((snippet) => {
    const heading = [snippet.title, snippet.language]
      .filter(Boolean)
      .join(" · ");
    // Converted one by one first, since that is what measures the text.
    const texts = convertToExcalidrawElements([
      ...(heading
        ? [{ type: "text", x: 0, y: 0, text: heading, fontSize: 16 }]
        : []),
      {
        ...{ type: "text", x: 0, y: 0, text: snippet.code, fontSize: 14 },
        fontFamily: FONT_FAMILY["Comic Shanns"], // Excalidraw's code font
      },
    ] as Input);
    const code = texts[texts.length - 1];
    const codeTop = CARD_PADDING + (heading ? texts[0].height + 10 : 0);
    return {
      ...{ texts, code, codeTop },
      beside: snippet.for ? shapes.get(snippet.for) : undefined,
      width: Math.max(...texts.map((t) => t.width)) + CARD_PADDING * 2,
      height: codeTop + code.height + CARD_PADDING,
    };
  });
  // Nothing but a title: the cards are the picture, so they go below it.
  const onlyText = diagram.every((e) => e.type === "text");
  const spots = placeCards(
    onlyText ? [] : [...diagram],
    cards,
    onlyText && diagram.length
      ? {
          x: Math.min(...diagram.map((e) => e.x)),
          y: Math.max(...diagram.map((e) => e.y + e.height)) + 24,
        }
      : pos,
  );

  const links: Elements = [];
  const drawn = cards.flatMap((card, i): Elements => {
    const { x, y } = spots[i];
    const groupIds = [crypto.randomUUID()]; // the card moves as one
    const [frame] = convertToExcalidrawElements([
      {
        ...{ type: "rectangle", x, y, width: card.width, height: card.height },
        ...{ backgroundColor: "#f8f9fa", strokeColor: "#868e96" },
        ...{ fillStyle: "solid", strokeWidth: 1, roughness: 0 },
      },
    ]);
    if (card.beside) {
      const from = card.beside;
      const start = { x: from.x + from.width, y: from.y + from.height / 2 };
      const end = { x: x - start.x, y: y + CARD_PADDING + 8 - start.y };
      links.push(
        ...convertToExcalidrawElements([
          {
            ...{ type: "line", ...start, width: end.x, height: end.y },
            points: [
              [0, 0],
              [end.x, end.y],
            ],
            ...{ strokeColor: "#868e96", strokeStyle: "dashed" },
            ...{ strokeWidth: 1, roughness: 0 },
          },
        ] as unknown as Input),
      );
    }
    return [
      { ...frame, groupIds },
      ...card.texts.map((text) => ({
        ...text,
        groupIds,
        x: x + CARD_PADDING,
        y: y + (text === card.code ? card.codeTop : CARD_PADDING),
        // Tells describeCanvas to keep the line breaks.
        ...(text === card.code ? { customData: { code: true } } : {}),
      })),
    ];
  });
  // The links go behind everything, so they never cross out a shape.
  return { links, drawn };
}

/**
 * Turns an AI diagram into Excalidraw elements placed at `pos`.
 * Browser only: Excalidraw measures text while converting.
 */
export async function toElements(
  result: DiagramResult,
  pos: { x: number; y: number },
) {
  // Excalidraw touches `window` on import, so load it lazily.
  const excalidraw = await import("@excalidraw/excalidraw");
  const { convertToExcalidrawElements, exportToCanvas, FONT_FAMILY } =
    excalidraw;
  const snippets = cleanSnippets(result.snippets);

  // Text is measured in the browser, so its font has to be there first. With no
  // whiteboard open nothing has loaded it yet, and labels would come out too
  // narrow and be cut off. Exporting is the public way to get it loaded.
  const text = [...result.elements, ...(result.connections ?? [])]
    .map((e) => ("text" in e ? e.text : "label" in e ? e.label : "") ?? "")
    .concat(snippets.map((s) => `${s.title} · ${s.language}`))
    .join(" ");
  const code = snippets.map((s) => s.code).join(" ");
  const sample = (id: string, text: string, fontFamily: number) => ({
    ...{ id, type: "text", x: 0, y: 0, width: 1, height: 1 },
    ...{ text, originalText: text, fontSize: 14, fontFamily },
  });
  await exportToCanvas({
    elements: [
      sample("font", text, FONT_FAMILY.Excalifont),
      ...(code ? [sample("code", code, FONT_FAMILY["Comic Shanns"])] : []),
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

  /** The text's colour, or one that can be read on the shape behind it. */
  const readable = (color: string, text: AiElement) => {
    const x = num(text.x) + 2;
    const y = num(text.y) + num(text.fontSize, 16) / 2;
    const behind = result.elements
      .slice(0, result.elements.indexOf(text))
      .filter(
        (e) =>
          SHAPE_TYPES.has(e.type) &&
          hex(e.backgroundColor, "") &&
          x >= num(e.x) &&
          x <= num(e.x) + num(e.width, DEFAULT_W) &&
          y >= num(e.y) &&
          y <= num(e.y) + num(e.height, DEFAULT_H),
      )
      .at(-1); // the last one drawn is on top
    return readableOn(color, hex(behind?.backgroundColor, "#ffffff"));
  };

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
        el.strokeColor = readable(hex(raw.strokeColor, ""), raw);
        el.text = String(raw.text ?? "");
        el.fontSize = num(raw.fontSize, 16);
      } else {
        el.width = Math.max(1, num(raw.width, DEFAULT_W));
        el.height = Math.max(1, num(raw.height, DEFAULT_H));
        el.strokeWidth = num(raw.strokeWidth, 1) || 1;
        el.roundness = { type: 3 };
        if (raw.text) {
          const ink = hex(raw.strokeColor, "#1e1e1e");
          el.label = {
            text: String(raw.text),
            fontSize: 14,
            strokeColor: readableOn(ink, hex(raw.backgroundColor, "#ffffff")),
          };
        }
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

  let diagram: Elements;
  try {
    diagram = convertToExcalidrawElements([...nodes, ...arrows] as Input);
  } catch {
    // a bad arrow shouldn't lose the whole diagram: retry with nodes only
    diagram = convertToExcalidrawElements(nodes as Input);
  }
  if (snippets.length === 0) return diagram;

  const shapes = new Map(
    nodes
      .filter((n) => n.type !== "text")
      .map((n) => {
        const id = n.id as string;
        const raw = rawById.get(id)!;
        const { w, h, cx, cy } = rect(raw);
        return [id, { x: cx - w / 2, y: cy - h / 2, width: w, height: h }];
      }),
  );
  const { links, drawn } = toCards(snippets, diagram, shapes, pos, excalidraw);
  return [...links, ...diagram, ...drawn];
}
