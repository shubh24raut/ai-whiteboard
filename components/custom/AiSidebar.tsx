"use client";

import * as React from "react";
import { ArrowUp, Loader2, Sparkles } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { AiPanelShell } from "@/components/custom/AiPanelShell";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";

import {
  AI_ERROR_TEXT,
  aiErrorCode,
  MAX_AI_REQUEST_LENGTH,
  type AiErrorCode,
} from "@/lib/aiErrors";
import { AI_TOOLS, type AiToolId } from "@/lib/aiPrompts";
import { toElements, type DiagramResult } from "@/lib/diagram";
import { getDocStore } from "@/lib/docStore";
import axios from "axios";

type Props = {
  projectId: string;
  /** The board's doc has text that a diagram can be based on. */
  hasDoc: boolean;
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

export function AiSidebar({
  projectId,
  hasDoc,
  open,
  onClose,
  excalidrawApi,
}: Props) {
  const [toolId, setToolId] = React.useState<AiToolId | null>(AI_TOOLS[0].id);
  const [prompt, setPrompt] = React.useState("");
  const [docWanted, setDocWanted] = React.useState(true);
  const useDoc = hasDoc && docWanted;
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState<AiErrorCode | null>(null);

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

  // Drop the diagram where the placeholder was, in the same update.
  const renderDiagram = async (
    result: DiagramResult,
    pos: { x: number; y: number },
  ) => {
    if (!excalidrawApi) return;
    const scene = await toElements(result, pos);
    const ids = new Set(placeholderIdsRef.current);
    const kept = excalidrawApi.getSceneElements().filter((e) => !ids.has(e.id));
    excalidrawApi.updateScene({ elements: [...kept, ...scene] });
    placeholderIdsRef.current = [];
    excalidrawApi.scrollToContent(scene, { fitToContent: true, animate: true });
  };

  const canGenerate = !isLoading && (useDoc || !!prompt.trim());

  const generateClickEvent = async () => {
    if (!canGenerate || !excalidrawApi) return;

    setIsLoading(true);
    setError(null);
    // one drop position, shared by the placeholder and the real diagram
    const pos = getDropPosition();
    await addAiPlaceholder(pos);

    try {
      if (useDoc) await getDocStore(projectId).saver.flush();
      const res = await axios.post<{ diagramResult: DiagramResult }>(
        "/api/ai/generate",
        { prompt, toolId, projectId, useDoc },
      );
      await renderDiagram(res.data.diagramResult, pos);
    } catch (err) {
      console.error("AI generate failed:", err);
      removePlaceholder();
      const response = axios.isAxiosError(err) ? err.response : undefined;
      const offline = axios.isAxiosError(err) && !response;
      setError(offline ? "offline" : aiErrorCode(response?.data));
    } finally {
      setIsLoading(false);
    }
  };

  if (!open) return null;

  return (
    <AiPanelShell
      subtitle="Turn your ideas into visual content"
      onClose={onClose}
    >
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
                  i === AI_TOOLS.length - 1 && i % 2 === 0 && "col-span-2",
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
              AI draws it on your canvas. Ask for code to get that too
            </p>
          </div>
          <Sparkles className="size-4 text-primary" />
        </div>

        <Textarea
          value={prompt}
          aria-label="Describe your idea"
          maxLength={MAX_AI_REQUEST_LENGTH}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              generateClickEvent();
            }
          }}
          rows={4}
          placeholder={
            useDoc
              ? "Optional: what to show from the doc. E.g. Only the checkout steps"
              : "E.g. Create a customer onboarding flow with signup, email verification and subscription decision…"
          }
          // the base Textarea grows with content (field-sizing-content) — cap it
          // and scroll instead so long prompts don't blow out the sidebar
          className="mt-2 max-h-40 resize-none overflow-y-auto field-sizing-fixed"
        />

        {hasDoc && (
          <Label className="mt-3 flex items-center gap-2.5 font-normal max-md:min-h-11">
            <Checkbox checked={docWanted} onCheckedChange={setDocWanted} />
            Use this board&apos;s doc
          </Label>
        )}

        <div role="alert">
          {error && (
            <p className="mt-3 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {AI_ERROR_TEXT[error]}
            </p>
          )}
        </div>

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
            disabled={!canGenerate}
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
    </AiPanelShell>
  );
}
