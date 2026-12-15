"use client";

import * as React from "react";
import { ArrowUp, Square } from "lucide-react";

import { AiPanelShell } from "@/components/custom/AiPanelShell";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { MAX_AI_REQUEST_LENGTH } from "@/lib/aiErrors";
import { DOC_TYPES, type DocTypeId } from "@/lib/docPrompts";
import { cn } from "@/lib/utils";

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
  error,
  onGenerate,
  onStop,
}: {
  open: boolean;
  onClose: () => void;
  docType: DocTypeId;
  onDocTypeChange: (id: DocTypeId) => void;
  hasDrawing: boolean;
  writing: boolean;
  error: string | null;
  onGenerate: (request: DocAiRequest) => void;
  onStop: () => void;
}) {
  // Stays mounted while closed, so the request text survives.
  const [prompt, setPrompt] = React.useState("");
  const [useDrawing, setUseDrawing] = React.useState(false);
  const promptRef = React.useRef<HTMLTextAreaElement>(null);

  React.useEffect(() => {
    if (open) promptRef.current?.focus();
  }, [open, docType]);

  if (!open) return null;

  const type = DOC_TYPES.find((t) => t.id === docType)!;
  const canGenerate = !writing && !!prompt.trim();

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
          <div className="mt-3 grid grid-cols-2 gap-2">
            {DOC_TYPES.map((t) => (
              <button
                key={t.id}
                type="button"
                aria-pressed={t.id === docType}
                onClick={() => onDocTypeChange(t.id)}
                className={cn(
                  "flex items-center gap-2.5 rounded-xl border bg-card p-2.5 text-left outline-none transition-colors hover:border-foreground/20 focus-visible:ring-[3px] focus-visible:ring-ring/50",
                  t.id === docType && "border-primary ring-1 ring-primary",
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
              </button>
            ))}
          </div>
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
            placeholder={type.placeholder}
            className="mt-2 max-h-40 resize-none overflow-y-auto field-sizing-fixed"
          />

          {hasDrawing && (
            <Label className="mt-3 flex items-center gap-2.5 font-normal max-md:min-h-11">
              <Checkbox
                checked={useDrawing}
                onCheckedChange={(checked) => setUseDrawing(checked)}
              />
              Use what&apos;s on the whiteboard
            </Label>
          )}

          <div role="alert">
            {error && (
              <p className="mt-3 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {error}
              </p>
            )}
          </div>

          <div className="mt-3 flex justify-end">
            {writing ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="max-md:h-11"
                onClick={onStop}
              >
                <Square />
                Stop
              </Button>
            ) : (
              <Button
                type="submit"
                size="sm"
                className="max-md:h-11"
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
