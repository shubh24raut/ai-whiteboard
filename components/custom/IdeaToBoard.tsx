"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowUp, Loader2 } from "lucide-react";

import { AiOptions } from "@/components/custom/AiOptions";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  AI_ERROR_TEXT,
  aiErrorCode,
  MAX_AI_REQUEST_LENGTH,
} from "@/lib/aiErrors";
import { AI_TOOLS, type AiToolId } from "@/lib/aiPrompts";
import { getCanvasStore } from "@/lib/canvasStore";
import { toElements, type DiagramResult } from "@/lib/diagram";
import { DOC_TYPES, type DocTypeId } from "@/lib/docPrompts";
import { setPendingDraft } from "@/lib/pendingDraft";

/** One request for the diagram, one for the doc. */
const REQUESTS_NEEDED = 2;

const DRAWING = "Drawing the diagram…";
const SLOW_AFTER_MS = 15_000;

/** Errors whose message is written for the person. */
class ShownError extends Error {}

async function post<T>(url: string, body: object, signal: AbortSignal) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  }).catch((err) => {
    if (signal.aborted) throw err;
    throw new ShownError(AI_ERROR_TEXT.offline);
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ShownError(data?.message ?? AI_ERROR_TEXT[aiErrorCode(data)]);
  }
  return data as T;
}

/** Turns one idea into a board with a diagram and a doc about it. */
export function IdeaToBoard({ left }: { left: number }) {
  const router = useRouter();
  const [idea, setIdea] = React.useState("");
  const [toolId, setToolId] = React.useState<AiToolId>(AI_TOOLS[0].id);
  const [docType, setDocType] = React.useState<DocTypeId>(DOC_TYPES[0].id);
  const [step, setStep] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const work = React.useRef<AbortController | null>(null);

  // Leaving the page stops the work, so it can't pull the person back later.
  React.useEffect(() => () => work.current?.abort(), []);

  // Say so when it takes long, or it looks stuck.
  const [slow, setSlow] = React.useState(false);
  React.useEffect(() => {
    if (step !== DRAWING) return;
    const timer = setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [step]);

  function cancel() {
    work.current?.abort();
    setStep(null);
  }

  const enough = left >= REQUESTS_NEEDED;

  async function create() {
    const prompt = idea.trim();
    if (step || !enough || !prompt) return;
    const controller = new AbortController();
    const { signal } = controller;
    work.current = controller;
    setError(null);

    try {
      setStep(DRAWING);
      const { diagramResult, requestId } = await post<{
        diagramResult: DiagramResult;
        requestId: number;
      }>("/api/ai/generate", { prompt, toolId }, signal);
      const elements = await toElements(diagramResult, { x: 0, y: 0 });

      // Only now is there something worth keeping, so a failed diagram never
      // leaves an empty board behind.
      setStep("Creating the board…");
      const projectId = crypto.randomUUID();
      const name = (diagramResult.title?.trim() || prompt).slice(0, 80);
      await post(
        "/api/boards",
        { name, projectId, aiRequestId: requestId },
        signal,
      );
      const { saver } = getCanvasStore(projectId);
      saver.queue({ elements, appState: {}, files: {} });
      await saver.flush(); // if this fails it keeps retrying by itself

      if (signal.aborted) return;
      setPendingDraft(projectId, { docType, prompt, useDrawing: true });
      router.push(`/board/${projectId}?view=doc`);
    } catch (err) {
      if (signal.aborted) return;
      if (!(err instanceof ShownError)) console.error("AI Helper failed:", err);
      setError(err instanceof ShownError ? err.message : AI_ERROR_TEXT.failed);
      setStep(null);
    }
  }

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        void create();
      }}
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor="idea">What&apos;s your idea?</Label>
        <Textarea
          id="idea"
          rows={4}
          value={idea}
          maxLength={MAX_AI_REQUEST_LENGTH}
          disabled={!!step}
          onChange={(e) => setIdea(e.target.value)}
          placeholder="E.g. An app where neighbours lend each other tools, with a map, booking and reviews"
          className="max-h-64 resize-none overflow-y-auto field-sizing-fixed"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <fieldset disabled={!!step}>
          <legend className="mb-3 text-sm font-medium">Diagram</legend>
          <AiOptions options={AI_TOOLS} value={toolId} onChange={setToolId} />
        </fieldset>
        <fieldset disabled={!!step}>
          <legend className="mb-3 text-sm font-medium">Doc</legend>
          <AiOptions
            options={DOC_TYPES}
            value={docType}
            onChange={setDocType}
          />
        </fieldset>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <Button
          type="submit"
          className="max-md:h-11"
          disabled={!!step || !enough || !idea.trim()}
        >
          {step ? <Loader2 className="animate-spin" /> : <ArrowUp />}
          {error ? "Try again" : "Create board"}
        </Button>
        {step === DRAWING && (
          <Button
            type="button"
            variant="outline"
            className="max-md:h-11"
            onClick={cancel}
          >
            Cancel
          </Button>
        )}
        <p role="status" className="text-sm text-muted-foreground">
          {(slow ? "Still drawing. It can take up to a minute." : step) ??
            (enough
              ? `Uses ${REQUESTS_NEEDED} of your ${left} AI requests left today.`
              : `You need ${REQUESTS_NEEDED} AI requests for this and have ${left} left today. You get more tomorrow.`)}
        </p>
      </div>
    </form>
  );
}
