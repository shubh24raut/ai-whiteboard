"use client";

import * as React from "react";
import { ArrowUp, Loader2, Sparkles, X } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";

import { AI_TOOLS, buildAiPrompt, type AiToolId } from "@/lib/aiPrompts";
import axios from "axios";

type Props = {
  open: boolean;
  onClose: () => void;
  excalidrawApi: ExcalidrawImperativeAPI | null;
};

// Stable ids for every element the "Generating…" card is made of, so we can
// remove exactly those once the real scene arrives (or the request fails).
const AI_PLACEHOLDER_IDS = {
  container: "ai-placeholder-container",
  title: "ai-placeholder-title",
  subtitle: "ai-placeholder-subtitle",
  skeleton1: "ai-placeholder-skeleton-1",
  skeleton2: "ai-placeholder-skeleton-2",
  skeleton3: "ai-placeholder-skeleton-3",
} as const;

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
type DiagramResult = {
  title?: string;
  elements: AiElement[];
  connections?: AiConnection[];
};

export function AiSidebar({ open, onClose, excalidrawApi }: Props) {
  const [toolId, setToolId] = React.useState<AiToolId | null>(AI_TOOLS[0].id);
  const [prompt, setPrompt] = React.useState("");
  const [isLoading, setIsLoading] = React.useState(false);

  // Real ids of the placeholder elements currently on the canvas.
  // convertToExcalidrawElements assigns its own ids, so we can't rely on
  // AI_PLACEHOLDER_IDS being what ends up in the scene.
  const placeholderIdsRef = React.useRef<string[]>([]);

  const tool = AI_TOOLS.find((t) => t.id === toolId) ?? null;

  const PLACEHOLDER_W = 460;
  const PLACEHOLDER_H = 280;

  const getDropPosition = () => {
    if (!excalidrawApi) return { x: 0, y: 0 };

    const elements = excalidrawApi
      .getSceneElements()
      .filter((e) => !e.isDeleted);

    // Board has content: drop just to the right of it.
    if (elements.length > 0) {
      const maxRight = Math.max(...elements.map((e) => e.x + e.width));
      const minTop = Math.min(...elements.map((e) => e.y));
      return { x: maxRight + 100, y: minTop };
    }

    // Empty board: drop at the centre of whatever the user is currently viewing.
    const { scrollX, scrollY, width, height, zoom } =
      excalidrawApi.getAppState();
    return {
      x: -scrollX + width / 2 / zoom.value - PLACEHOLDER_W / 2,
      y: -scrollY + height / 2 / zoom.value - PLACEHOLDER_H / 2,
    };
  };

  const addAiPlaceholder = async (pos: { x: number; y: number }) => {
    if (!excalidrawApi) return;
    // Excalidraw touches `window` on import, so load it lazily on the client.
    const { convertToExcalidrawElements } =
      await import("@excalidraw/excalidraw");
    const { x, y } = pos;
    const kind = tool
      ? tool.name.toLowerCase().replace("generate ", "")
      : "diagram";

    const pad = 32;
    const bar = {
      type: "rectangle" as const,
      height: 26,
      strokeColor: "transparent",
      backgroundColor: "#d0bfff",
      fillStyle: "solid" as const,
      strokeWidth: 1,
      roughness: 0,
      roundness: { type: 3 as const },
    };

    const placeholderElements = convertToExcalidrawElements([
      // card
      {
        type: "rectangle",
        id: AI_PLACEHOLDER_IDS.container,
        x,
        y,
        width: PLACEHOLDER_W,
        height: PLACEHOLDER_H,
        strokeColor: "#6741d9",
        backgroundColor: "#f3f0ff",
        fillStyle: "hachure",
        strokeWidth: 2,
        roughness: 1,
        roundness: { type: 3 },
      },
      // heading
      {
        type: "text",
        id: AI_PLACEHOLDER_IDS.title,
        x: x + pad,
        y: y + pad,
        text: "✨ Generating with AI",
        fontSize: 28,
        fontFamily: 1,
        strokeColor: "#6741d9",
      },
      // subtitle
      {
        type: "text",
        id: AI_PLACEHOLDER_IDS.subtitle,
        x: x + pad,
        y: y + pad + 44,
        text: `Preparing your ${kind}…`,
        fontSize: 16,
        fontFamily: 1,
        strokeColor: "#868e96",
      },
      // skeleton bars
      {
        ...bar,
        id: AI_PLACEHOLDER_IDS.skeleton1,
        x: x + pad,
        y: y + pad + 92,
        width: PLACEHOLDER_W - pad * 2,
      },
      {
        ...bar,
        id: AI_PLACEHOLDER_IDS.skeleton2,
        x: x + pad,
        y: y + pad + 130,
        width: PLACEHOLDER_W - pad * 2 - 20,
      },
      {
        ...bar,
        id: AI_PLACEHOLDER_IDS.skeleton3,
        x: x + pad,
        y: y + pad + 168,
        width: (PLACEHOLDER_W - pad * 2) * 0.55,
      },
    ]);

    // remember what actually landed in the scene so we can remove it later
    placeholderIdsRef.current = placeholderElements.map((e) => e.id);

    excalidrawApi.updateScene({
      elements: [...excalidrawApi.getSceneElements(), ...placeholderElements],
    });
    // Make sure the new element is actually in view.
    excalidrawApi.scrollToContent(placeholderElements, {
      fitToContent: true,
      animate: true,
    });
  };

  const removePlaceholder = () => {
    if (!excalidrawApi || placeholderIdsRef.current.length === 0) return;
    const ids = new Set(placeholderIdsRef.current);
    excalidrawApi.updateScene({
      elements: excalidrawApi.getSceneElements().filter((e) => !ids.has(e.id)),
    });
    placeholderIdsRef.current = [];
  };

  // Turn the AI response into Excalidraw elements, drop them where the
  // placeholder was, and remove the placeholder in the same update.
  const renderDiagram = async (
    result: DiagramResult,
    pos: { x: number; y: number },
  ) => {
    if (!excalidrawApi) return;
    const { convertToExcalidrawElements } =
      await import("@excalidraw/excalidraw");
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
          ...(c.label
            ? { label: { text: String(c.label), fontSize: 13 } }
            : {}),
        };
      });

    let scene;
    try {
      scene = convertToExcalidrawElements([
        ...nodes,
        ...arrows,
      ] as Parameters<typeof convertToExcalidrawElements>[0]);
    } catch {
      // a bad arrow shouldn't lose the whole diagram — retry with nodes only
      try {
        scene = convertToExcalidrawElements(
          nodes as Parameters<typeof convertToExcalidrawElements>[0],
        );
      } catch (err) {
        console.error("Could not convert AI scene:", err);
        removePlaceholder();
        return;
      }
    }

    const ids = new Set(placeholderIdsRef.current);
    const kept = excalidrawApi
      .getSceneElements()
      .filter((e) => !ids.has(e.id));
    excalidrawApi.updateScene({ elements: [...kept, ...scene] });
    placeholderIdsRef.current = [];
    excalidrawApi.scrollToContent(scene, { fitToContent: true, animate: true });
  };

  const generateClickEvent = async () => {
    if (!prompt.trim() || !excalidrawApi) return;

    setIsLoading(true);
    // one drop position, shared by the placeholder and the real diagram
    const pos = getDropPosition();
    await addAiPlaceholder(pos);

    try {
      const currentAiTool = AI_TOOLS.find((t) => t.id === toolId);
      const res = await axios.post<{
        success: boolean;
        diagramResult: DiagramResult;
      }>("/api/ai/generate", {
        userInput: prompt,
        type: currentAiTool?.name,
        systemPrompt: currentAiTool?.prompt,
      });

      const result = res.data?.diagramResult;
      if (!result?.elements?.length) {
        removePlaceholder();
        return;
      }
      await renderDiagram(result, pos);
    } catch (err) {
      console.error("AI generate failed:", err);
      removePlaceholder();
    } finally {
      setIsLoading(false);
    }
  };



  if (!open) return null;

  return (
    <aside
      className={cn(
        "absolute right-4 top-4 z-30 flex max-h-[calc(100%-2rem)] w-92 max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border bg-background shadow-2xl",
        "animate-in slide-in-from-right-4 fade-in duration-200",
      )}
    >
      {/* header */}
      <div className="relative flex items-start gap-3 p-4">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-linear-to-br from-indigo-500 to-violet-600 text-white shadow-sm">
          <Sparkles className="size-5" />
        </span>
        <div className="min-w-0 pr-6">
          <h3 className="font-semibold">AI Helper</h3>
          <p className="text-xs text-muted-foreground">
            Turn your ideas into visual content
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close AI Helper"
          className="absolute right-3 top-3 rounded-md p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <X className="size-4" />
        </button>
      </div>

      {/* tools */}
      <div className="min-h-0 flex-1 overflow-y-auto border-t px-4 py-3">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          What do you want to create?
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {AI_TOOLS.map((t, i) => {
            const selected = t.id === toolId;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setToolId(selected ? null : t.id)}
                className={cn(
                  "relative flex items-center gap-2.5 rounded-xl border bg-card p-2.5 text-left transition-colors hover:border-foreground/20",
                  selected && "border-primary ring-1 ring-primary",
                  i === AI_TOOLS.length - 1 && "col-span-2",
                )}
              >
                <span
                  className={cn(
                    "grid size-8 shrink-0 place-items-center rounded-lg",
                    t.iconClass,
                  )}
                >
                  <t.icon className="size-4" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">
                    {t.name}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {t.desc}
                  </span>
                </span>
                {selected && (
                  <span className="absolute right-2 top-2 size-1.5 rounded-full bg-primary" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* prompt */}
      <div className="shrink-0 border-t p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium">Describe your idea</p>
            <p className="text-xs text-muted-foreground">
              AI will generate it directly on your canvas
            </p>
          </div>
          <Sparkles className="size-4 text-primary" />
        </div>

        <Textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              generateClickEvent();
            }
          }}
          rows={4}
          placeholder="E.g. Create a customer onboarding flow with signup, email verification and subscription decision…"
          // the base Textarea grows with content (field-sizing-content) — cap it
          // and scroll instead so long prompts don't blow out the sidebar
          className="mt-2 max-h-40 resize-none overflow-y-auto field-sizing-fixed"
        />

        <div className="mt-3 flex items-center justify-between gap-2">
          {tool ? (
            <span className="truncate rounded-full border px-2.5 py-1 text-xs text-muted-foreground">
              {tool.name}
            </span>
          ) : (
            <span />
          )}
          <Button
            size="sm"
            onClick={generateClickEvent}
            className="shrink-0 gap-1.5"
            disabled={isLoading || !prompt.trim()}
          >
            {isLoading ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                Generate
                <ArrowUp className="size-4" />
              </>
            )}
          </Button>
        </div>
      </div>

      {/* footer */}
      <div className="flex items-center justify-between border-t px-4 py-2.5 text-xs text-muted-foreground">
        <span>AI generated content can be edited afterwards</span>
        <span className="flex items-center gap-1">
          <Sparkles className="size-3" />
          AI
        </span>
      </div>
    </aside>
  );
}
