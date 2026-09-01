"use client";

import dynamic from "next/dynamic";
import "@excalidraw/excalidraw/index.css";
import "./whiteboard-theme.css";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTheme } from "next-themes";
import axios from "axios";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";

import { toast } from "@/components/ui/toast";
import { AiButton } from "@/components/custom/AiButton";
import { AiSidebar } from "@/components/custom/AiSidebar";

// Excalidraw accesses `window` on import, so it can't be server-rendered.
const Excalidraw = dynamic(
  () => import("@excalidraw/excalidraw").then((m) => m.Excalidraw),
  {
    ssr: false,
    loading: () => (
      <div className="grid h-full place-items-center text-sm text-muted-foreground">
        Loading canvas…
      </div>
    ),
  },
);

const SAVE_DEBOUNCE_MS = 5000;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type SceneElements = readonly any[];
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type SceneAppState = any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type SceneFiles = any;

function Whiteboard({ projectId }: { projectId: string }) {
  const { resolvedTheme } = useTheme();
  const [aiOpen, setAiOpen] = useState(false);
  const [excalidrawApi, setExcalidrawApi] =
    useState<ExcalidrawImperativeAPI | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSavedVersion = useRef<number | null>(null);
  const inFlight = useRef(false);

  const saveCanvas = useCallback(
    async (
      elements: SceneElements,
      appState: SceneAppState,
      files: SceneFiles,
    ) => {
      if (inFlight.current) return;
      inFlight.current = true;
      try {
        // Reduce appState to persistable keys (drops the collaborators Map,
        // cursor/scroll/selection state, etc.).
        const { serializeAsJSON } = await import("@excalidraw/excalidraw");
        const scene = JSON.parse(
          serializeAsJSON(elements, appState, files ?? {}, "local"),
        );

        await axios.post("/api/canvas", {
          projectId,
          elements: scene.elements,
          appState: scene.appState,
          files: scene.files,
        });

        toast.add({ type: "success", title: "Canvas saved" });
      } catch (err) {
        console.error("Failed to save canvas:", err);
        toast.add({
          type: "error",
          title: "Couldn't save canvas",
          description: "It'll retry on your next change.",
        });
        // allow the next change to retry this scene
        lastSavedVersion.current = null;
      } finally {
        inFlight.current = false;
      }
    },
    [projectId],
  );

  const handleCanvasChange = useCallback(
    (elements: SceneElements, appState: SceneAppState, files: SceneFiles) => {
      if (saveTimer.current) clearTimeout(saveTimer.current);

      saveTimer.current = setTimeout(async () => {
        // Excalidraw fires onChange on selection/hover too — skip if the
        // actual scene content hasn't changed.
        const { getSceneVersion } = await import("@excalidraw/excalidraw");
        const version = getSceneVersion(elements);
        if (version === lastSavedVersion.current) return;
        lastSavedVersion.current = version;
        // void saveCanvas(elements, appState, files);
      }, SAVE_DEBOUNCE_MS);
    },
    [saveCanvas],
  );

  useEffect(() => {
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, []);

  return (
    <div className="relative h-full w-full">
      <Excalidraw
        excalidrawAPI={setExcalidrawApi}
        theme={resolvedTheme === "dark" ? "dark" : "light"}
        onChange={handleCanvasChange}
      />

      {/* floating AI trigger — sits just left of Excalidraw's "?" help button */}
      {!aiOpen && (
        <AiButton
          onClick={() => setAiOpen(true)}
          className="absolute bottom-4 right-14 z-20"
        />
      )}

      <AiSidebar
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        excalidrawApi={excalidrawApi}
      />
    </div>
  );
}

export default Whiteboard;
