"use client";

import * as React from "react";
import {
  ArrowUp,
  Monitor,
  Network,
  Smartphone,
  Sparkles,
  Waypoints,
  Workflow,
  X,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";

type Preset = {
  id: string;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
  iconClass: string;
};

type Props = {
  open: boolean;
  onClose: () => void;
  excalidrawApi: ExcalidrawImperativeAPI | null;
};

const PRESETS: Preset[] = [
  {
    id: "diagram",
    label: "Generate Diagram",
    desc: "Create visual diagrams",
    icon: Workflow,
    iconClass: "bg-indigo-500/10 text-indigo-500",
  },
  {
    id: "flowchart",
    label: "Flowchart",
    desc: "Visualize workflows",
    icon: Waypoints,
    iconClass: "bg-violet-500/10 text-violet-500",
  },
  {
    id: "architecture",
    label: "Architecture",
    desc: "Design system architecture",
    icon: Network,
    iconClass: "bg-sky-500/10 text-sky-500",
  },
  {
    id: "web",
    label: "Web Mockup",
    desc: "Generate web wireframes",
    icon: Monitor,
    iconClass: "bg-emerald-500/10 text-emerald-500",
  },
  {
    id: "mobile",
    label: "Mobile Mockup",
    desc: "Generate app wireframes",
    icon: Smartphone,
    iconClass: "bg-rose-500/10 text-rose-500",
  },
];

export function AiSidebar({ open, onClose, excalidrawApi }: Props) {
  const AI_PLACEHOLDER_ID = "ai-placeholder";
  const [presetId, setPresetId] = React.useState<string | null>(null);
  const [prompt, setPrompt] = React.useState("");

  const preset = PRESETS.find((p) => p.id === presetId) ?? null;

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

  const addAiPlaceholder = async () => {
    if (!excalidrawApi) return;
    // Excalidraw touches `window` on import, so load it lazily on the client.
    const { convertToExcalidrawElements } = await import(
      "@excalidraw/excalidraw"
    );
    const { x, y } = getDropPosition();
    const subtitle = preset
      ? `Preparing your ${preset.label.toLowerCase()}…`
      : "Preparing your diagram…";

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
        id: AI_PLACEHOLDER_ID,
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
        x: x + pad,
        y: y + pad + 44,
        text: subtitle,
        fontSize: 16,
        fontFamily: 1,
        strokeColor: "#868e96",
      },
      // skeleton bars
      { ...bar, x: x + pad, y: y + pad + 92, width: PLACEHOLDER_W - pad * 2 },
      { ...bar, x: x + pad, y: y + pad + 130, width: PLACEHOLDER_W - pad * 2 - 20 },
      { ...bar, x: x + pad, y: y + pad + 168, width: (PLACEHOLDER_W - pad * 2) * 0.55 },
    ]);

    const currentElements = excalidrawApi.getSceneElements();
    excalidrawApi.updateScene({
      elements: [...currentElements, ...placeholderElements],
    });
    // Make sure the new element is actually in view.
    excalidrawApi.scrollToContent(placeholderElements, {
      fitToContent: true,
      animate: true,
    });
  };

  const generateClickEvent = () => {
    void addAiPlaceholder();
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

      {/* presets */}
      <div className="min-h-0 flex-1 overflow-y-auto border-t px-4 py-3">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          What do you want to create?
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {PRESETS.map((p, i) => {
            const selected = p.id === presetId;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setPresetId(selected ? null : p.id)}
                className={cn(
                  "relative flex items-center gap-2.5 rounded-xl border bg-card p-2.5 text-left transition-colors hover:border-foreground/20",
                  selected && "border-primary ring-1 ring-primary",
                  i === PRESETS.length - 1 && "col-span-2",
                )}
              >
                <span
                  className={cn(
                    "grid size-8 shrink-0 place-items-center rounded-lg",
                    p.iconClass,
                  )}
                >
                  <p.icon className="size-4" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">
                    {p.label}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {p.desc}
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
              void addAiPlaceholder();
            }
          }}
          rows={4}
          placeholder="E.g. Create a customer onboarding flow with signup, email verification and subscription decision…"
          className="mt-2 resize-none"
        />

        <div className="mt-3 flex items-center justify-between gap-2">
          {preset ? (
            <span className="truncate rounded-full border px-2.5 py-1 text-xs text-muted-foreground">
              {preset.label}
            </span>
          ) : (
            <span />
          )}
          <Button
            size="sm"
            disabled={!prompt.trim()}
            onClick={generateClickEvent}
            className="shrink-0 gap-1.5"
          >
            Generate
            <ArrowUp className="size-4" />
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
