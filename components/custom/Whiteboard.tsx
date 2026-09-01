"use client";

import * as React from "react";
import {
  ArrowUpRight,
  Circle,
  Eraser,
  Hand,
  Minus,
  MousePointer2,
  Pencil,
  Plus,
  Square,
  StickyNote,
  Type,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

const TOOLS = [
  { id: "select", icon: MousePointer2, label: "Select" },
  { id: "hand", icon: Hand, label: "Pan" },
  { id: "rectangle", icon: Square, label: "Rectangle" },
  { id: "ellipse", icon: Circle, label: "Ellipse" },
  { id: "arrow", icon: ArrowUpRight, label: "Arrow" },
  { id: "line", icon: Minus, label: "Line" },
  { id: "draw", icon: Pencil, label: "Draw" },
  { id: "text", icon: Type, label: "Text" },
  { id: "note", icon: StickyNote, label: "Sticky note" },
  { id: "eraser", icon: Eraser, label: "Eraser" },
] as const;

// indices that get a divider before them
const DIVIDERS = new Set([2, 6]);

export function Whiteboard({ projectId }: { projectId: string }) {
  void projectId; // TODO: load / persist canvas contents for this board
  const [tool, setTool] = React.useState<string>("select");
  const [zoom, setZoom] = React.useState(100);

  return (
    <div className="relative h-full w-full overflow-hidden bg-muted/20">
      {/* infinite-canvas dot grid */}
      <div
        aria-hidden
        className="absolute inset-0"
        style={{
          backgroundImage:
            "radial-gradient(color-mix(in oklab, var(--foreground) 14%, transparent) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
      />

      <div className="pointer-events-none absolute inset-0 grid place-items-center">
        <p className="text-sm text-muted-foreground">
          Pick a tool and start drawing
        </p>
      </div>

      {/* left toolbar */}
      <div className="absolute left-3 top-1/2 flex -translate-y-1/2 flex-col gap-0.5 rounded-xl border bg-background p-1 shadow-md">
        {TOOLS.map((t, i) => (
          <React.Fragment key={t.id}>
            {DIVIDERS.has(i) && <Separator className="my-0.5" />}
            <Button
              variant={tool === t.id ? "secondary" : "ghost"}
              size="icon-sm"
              aria-label={t.label}
              aria-pressed={tool === t.id}
              onClick={() => setTool(t.id)}
            >
              <t.icon className="size-4" />
            </Button>
          </React.Fragment>
        ))}
      </div>

      {/* zoom control */}
      <div className="absolute bottom-3 right-3 flex items-center gap-0.5 rounded-lg border bg-background p-1 shadow-md">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Zoom out"
          onClick={() => setZoom((z) => Math.max(25, z - 10))}
        >
          <Minus className="size-4" />
        </Button>
        <button
          type="button"
          onClick={() => setZoom(100)}
          className="min-w-12 rounded-md px-1 py-1 text-xs font-medium tabular-nums text-muted-foreground hover:text-foreground"
        >
          {zoom}%
        </button>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Zoom in"
          onClick={() => setZoom((z) => Math.min(400, z + 10))}
        >
          <Plus className="size-4" />
        </Button>
      </div>
    </div>
  );
}
