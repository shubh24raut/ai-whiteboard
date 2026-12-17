"use client";

import * as React from "react";
import { ArrowUp, Sparkles, Square } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { AI_CARD, AiCanvasCard } from "@/components/custom/AiCanvasCard";
import { AiStatus } from "@/components/custom/AiStatus";
import { AiPanelShell } from "@/components/custom/AiPanelShell";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";

import { AI_ERROR_TEXT, MAX_AI_REQUEST_LENGTH } from "@/lib/aiErrors";
import { AI_TOOLS, type AiToolId } from "@/lib/aiPrompts";
import { toElements, type DiagramResult } from "@/lib/diagram";
import { askForDiagram, DiagramAiError } from "@/lib/diagramAi";
import {
  diagramStatus,
  diagramWaiting,
  type AiStatusText,
} from "@/lib/aiStatus";
import { getDocStore } from "@/lib/docStore";

type Props = {
  projectId: string;
  /** The board's doc has text that a diagram can be based on. */
  hasDoc: boolean;
  open: boolean;
  onClose: () => void;
  excalidrawApi: ExcalidrawImperativeAPI | null;
};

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
  const [error, setError] = React.useState<string | null>(null);
  /** Name of the model behind the latest diagram. */
  const [madeBy, setMadeBy] = React.useState<string | null>(null);
  /** The diagram being made right now: where it goes and how far it is. */
  const [job, setJob] = React.useState<{
    at: { x: number; y: number };
    status: AiStatusText;
    waiting: string[];
  } | null>(null);
  const isLoading = !!job;
  const work = React.useRef<AbortController | null>(null);

  // Leaving the whiteboard stops the work.
  React.useEffect(() => () => work.current?.abort(), []);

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
      x: -scrollX + width / 2 / zoom.value - AI_CARD.width / 2,
      y: -scrollY + height / 2 / zoom.value - AI_CARD.height / 2,
    };
  };

  /** Brings the place where the diagram will appear into view. */
  const showPlace = async (pos: { x: number; y: number }) => {
    if (!excalidrawApi) return;
    // Excalidraw touches `window` on import, so load it lazily on the client.
    const { convertToExcalidrawElements } =
      await import("@excalidraw/excalidraw");
    const place = convertToExcalidrawElements([
      { type: "rectangle", ...pos, ...AI_CARD },
    ]);
    excalidrawApi.scrollToContent(place, { fitToContent: true, animate: true });
  };

  const renderDiagram = async (
    result: DiagramResult,
    pos: { x: number; y: number },
  ) => {
    if (!excalidrawApi) return;
    const scene = await toElements(result, pos);
    excalidrawApi.updateScene({
      elements: [...excalidrawApi.getSceneElements(), ...scene],
    });
    excalidrawApi.scrollToContent(scene, { fitToContent: true, animate: true });
  };

  const canGenerate = !isLoading && (useDoc || !!prompt.trim());

  const generate = async () => {
    if (!canGenerate || !excalidrawApi) return;
    const controller = new AbortController();
    work.current = controller;
    const { signal } = controller;

    setError(null);
    setMadeBy(null);
    const at = getDropPosition();
    const waiting = diagramWaiting(toolId);
    setJob({ at, waiting, status: { text: "Getting started…" } });

    try {
      await showPlace(at);
      // AI reads the stored doc, so store the latest words first.
      if (useDoc) await getDocStore(projectId).saver.flush();
      const { diagramResult, model } = await askForDiagram(
        { prompt, toolId, projectId, useDoc },
        (stage) => setJob({ at, waiting, status: diagramStatus(stage) }),
        signal,
      );
      await renderDiagram(diagramResult, at);
      setMadeBy(model);
    } catch (err) {
      if (signal.aborted) return; // the person pressed Stop
      if (!(err instanceof DiagramAiError)) {
        console.error("AI generate failed:", err);
      }
      setError(
        err instanceof DiagramAiError ? err.message : AI_ERROR_TEXT.failed,
      );
    } finally {
      if (work.current === controller) setJob(null);
    }
  };

  const card = job && excalidrawApi && (
    <AiCanvasCard api={excalidrawApi} {...job} />
  );
  if (!open) return card;

  return (
    <>
      {card}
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
                void generate();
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
                {error}
              </p>
            )}
          </div>

          <div className="mt-3 flex min-h-8 items-center justify-between gap-3">
            {job ? (
              <AiStatus status={job.status} waiting={job.waiting} />
            ) : (
              <p
                role="status"
                className="truncate text-xs text-muted-foreground"
              >
                {madeBy && `Made with ${madeBy}`}
              </p>
            )}
            {job ? (
              <Button
                size="sm"
                variant="outline"
                className="shrink-0 max-md:h-11"
                onClick={() => work.current?.abort()}
              >
                <Square />
                Stop
              </Button>
            ) : (
              <Button
                size="sm"
                onClick={() => void generate()}
                className="shrink-0 gap-1.5 max-md:h-11"
                disabled={!canGenerate}
              >
                Generate
                <ArrowUp className="size-4" />
              </Button>
            )}
          </div>
        </div>
      </AiPanelShell>
    </>
  );
}
