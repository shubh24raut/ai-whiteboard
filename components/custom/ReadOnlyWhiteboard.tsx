"use client";

import dynamic from "next/dynamic";
import "@excalidraw/excalidraw/index.css";
import "./whiteboard-theme.css";
import { useTheme } from "next-themes";

import type { CanvasScene } from "@/lib/canvasStore";

// Excalidraw accesses `window` on import, so it can't be server-rendered.
const Excalidraw = dynamic(
  () => import("@excalidraw/excalidraw").then((m) => m.Excalidraw),
  { ssr: false, loading: () => <Message>Loading canvas…</Message> },
);

function Message({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid h-full place-items-center p-6 text-sm text-muted-foreground">
      {children}
    </div>
  );
}

/** The drawing for people who can look but not change it. Never saves. */
export function ReadOnlyWhiteboard({
  scene,
}: {
  scene: { elements: unknown[]; files: Record<string, unknown> };
}) {
  const { resolvedTheme } = useTheme();

  if (scene.elements.length === 0) {
    return <Message>This whiteboard is empty.</Message>;
  }
  return (
    <div className="h-full w-full">
      <Excalidraw
        viewModeEnabled
        initialData={{
          elements: scene.elements as CanvasScene["elements"],
          files: scene.files as CanvasScene["files"],
          scrollToContent: true,
        }}
        theme={resolvedTheme === "dark" ? "dark" : "light"}
      />
    </div>
  );
}
