"use client";

import * as React from "react";
import { Sparkles } from "lucide-react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";

import { AiStatus } from "@/components/custom/AiStatus";
import type { AiStatusText } from "@/lib/aiStatus";

export const AI_CARD = { width: 460, height: 190 };

/**
 * Holds the diagram's place on the canvas while AI works. It floats over the
 * drawing and isn't part of it, so it never gets saved.
 */
export function AiCanvasCard({
  api,
  at,
  status,
  waiting,
}: {
  api: ExcalidrawImperativeAPI;
  /** Where the diagram will go, in the drawing's own coordinates. */
  at: { x: number; y: number };
  status: AiStatusText;
  waiting: string[];
}) {
  const [view, setView] = React.useState(() => {
    const { scrollX, scrollY, zoom } = api.getAppState();
    return { scrollX, scrollY, zoom: zoom.value };
  });
  React.useEffect(
    () =>
      api.onScrollChange((scrollX, scrollY, zoom) =>
        setView({ scrollX, scrollY, zoom: zoom.value }),
      ),
    [api],
  );

  return (
    <div className="pointer-events-none absolute inset-0 z-[3] overflow-hidden">
      <div
        style={{
          ...AI_CARD,
          transform: `translate(${(at.x + view.scrollX) * view.zoom}px, ${(at.y + view.scrollY) * view.zoom}px) scale(${view.zoom})`,
        }}
        className="flex origin-top-left flex-col rounded-2xl border border-indigo-500/40 bg-background p-6 shadow-lg"
      >
        <div className="flex items-center gap-3">
          <Sparkles className="size-5 shrink-0 animate-pulse text-indigo-500 motion-reduce:animate-none" />
          <AiStatus
            quiet
            status={status}
            waiting={waiting}
            className="text-lg font-medium"
          />
        </div>
        <div className="mt-6 flex flex-col gap-3">
          {["w-full", "w-11/12", "w-3/5"].map((width) => (
            <div
              key={width}
              className={`h-5 rounded-md bg-[linear-gradient(110deg,var(--muted)_35%,var(--accent-foreground)_50%,var(--muted)_65%)] bg-[length:200%_100%] opacity-20 animate-[ai-shimmer_2.4s_linear_infinite] motion-reduce:animate-none ${width}`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
