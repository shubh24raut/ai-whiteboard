"use client";

import * as React from "react";
import { ArrowUp, Square } from "lucide-react";

import { AiOptions } from "@/components/custom/AiOptions";
import { AiPanelShell } from "@/components/custom/AiPanelShell";
import { AiStatus } from "@/components/custom/AiStatus";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { MAX_AI_REQUEST_LENGTH } from "@/lib/aiErrors";
import type { AiStatusText } from "@/lib/aiStatus";
import { DOC_TYPES, type DocTypeId } from "@/lib/docPrompts";

export type DocAiRequest = {
  docType: DocTypeId;
  prompt: string;
  useDrawing: boolean;
};

export function DocAiPanel({
  open,
  onClose,
  docType,
  onDocTypeChange,
  hasDrawing,
  writing,
  waiting,
  madeBy,
  error,
  onGenerate,
  onStop,
  initial,
}: {
  open: boolean;
  onClose: () => void;
  docType: DocTypeId;
  onDocTypeChange: (id: DocTypeId) => void;
  hasDrawing: boolean;
  /** What the draft being written is up to, if there is one. */
  writing: AiStatusText | null;
  waiting: string[];
  /** Name of the model behind the latest draft. */
  madeBy: string | null;
  error: string | null;
  onGenerate: (request: DocAiRequest) => void;
  onStop: () => void;
  /** Request the panel starts with, when AI Helper sent the person here. */
  initial: DocAiRequest | null;
}) {
  // Stays mounted while closed, so the request text survives.
  const [prompt, setPrompt] = React.useState(initial?.prompt ?? "");
  const [drawingWanted, setDrawingWanted] = React.useState(true);
  const useDrawing = hasDrawing && drawingWanted;
  const promptRef = React.useRef<HTMLTextAreaElement>(null);

  React.useEffect(() => {
    if (open) promptRef.current?.focus();
  }, [open, docType]);

  if (!open) return null;

  const type = DOC_TYPES.find((t) => t.id === docType)!;
  const canGenerate = !writing && (useDrawing || !!prompt.trim());

  function generate() {
    if (canGenerate) onGenerate({ docType, prompt, useDrawing });
  }

  return (
    <AiPanelShell
      subtitle="Draft a doc, then edit it yourself"
      onClose={onClose}
    >
      <form
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={(e) => {
          e.preventDefault();
          generate();
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") onClose();
        }}
      >
        <fieldset className="min-h-0 flex-1 overflow-y-auto border-t px-4 py-3">
          <legend className="sr-only">Type of doc</legend>
          <p
            aria-hidden
            className="text-xs font-medium uppercase tracking-wider text-muted-foreground"
          >
            What do you want to write?
          </p>
          <AiOptions
            className="mt-3"
            options={DOC_TYPES}
            value={docType}
            onChange={onDocTypeChange}
          />
        </fieldset>

        <div className="shrink-0 border-t p-4">
          <Label htmlFor="doc-ai-prompt">What should it cover?</Label>
          <Textarea
            id="doc-ai-prompt"
            ref={promptRef}
            value={prompt}
            maxLength={MAX_AI_REQUEST_LENGTH}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (
                e.key === "Enter" &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing
              ) {
                e.preventDefault();
                generate();
              }
            }}
            rows={4}
            placeholder={
              useDrawing
                ? "Optional: what to write from the whiteboard. E.g. Only the checkout steps"
                : type.placeholder
            }
            className="mt-2 max-h-40 resize-none overflow-y-auto field-sizing-fixed"
          />

          {hasDrawing && (
            <Label className="mt-3 flex items-center gap-2.5 font-normal max-md:min-h-11">
              <Checkbox
                checked={drawingWanted}
                onCheckedChange={setDrawingWanted}
              />
              Use this board&apos;s whiteboard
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
            {writing ? (
              <AiStatus quiet status={writing} waiting={waiting} />
            ) : (
              <p className="truncate text-xs text-muted-foreground">
                {madeBy && `Made with ${madeBy}`}
              </p>
            )}
            {writing ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="shrink-0 max-md:h-11"
                onClick={onStop}
              >
                <Square />
                Stop
              </Button>
            ) : (
              <Button
                type="submit"
                size="sm"
                className="shrink-0 max-md:h-11"
                disabled={!canGenerate}
              >
                {error ? "Try again" : "Generate"}
                <ArrowUp />
              </Button>
            )}
          </div>
        </div>
      </form>
    </AiPanelShell>
  );
}
