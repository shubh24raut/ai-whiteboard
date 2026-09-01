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
import { useBoardCanvas } from "@/components/custom/BoardCanvasProvider";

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
  const { registerSave } = useBoardCanvas();
  const [aiOpen, setAiOpen] = useState(false);
  const [excalidrawApi, setExcalidrawApi] =
    useState<ExcalidrawImperativeAPI | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSavedVersion = useRef<number | null>(null);
  const inFlight = useRef(false);
  // latest scene seen by onChange, kept so we can flush a pending save on unmount
  const pendingScene = useRef<
    [SceneElements, SceneAppState, SceneFiles] | null
  >(null);

  // Fetch the saved scene once, on mount. Excalidraw accepts a promise for
  // `initialData` and shows its own loader until it resolves.
  const [initialData] = useState(() =>
    axios
      .get("/api/canvas", { params: { projectId } })
      .then(async ({ data }) => {
        const elements = (data?.canvas?.elements ?? []) as SceneElements;
        const files = (data?.canvas?.files ?? {}) as SceneFiles;
        // Mark this version as already-saved so the first onChange (which
        // Excalidraw fires right after applying initialData) doesn't re-save.
        const { getSceneVersion } = await import("@excalidraw/excalidraw");
        lastSavedVersion.current = getSceneVersion(elements);
        return { elements, files, scrollToContent: true };
      })
      .catch((err) => {
        console.error("Failed to load canvas:", err);
        return null;
      }),
  );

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
        const excalidraw = await import("@excalidraw/excalidraw");
        const scene = JSON.parse(
          excalidraw.serializeAsJSON(elements, appState, files ?? {}, "local"),
        );

        // Small JPEG preview of the canvas — null when the board is empty so
        // the dashboard listing keeps the placeholder tile.
        let thumbnail: string | null = null;
        if (scene.elements.length > 0) {
          try {
            const canvas = await excalidraw.exportToCanvas({
              elements: scene.elements,
              files: files ?? null,
              appState: {
                ...scene.appState,
                exportBackground: true,
                viewBackgroundColor: "#ffffff",
              },
              getDimensions: (width: number, height: number) => {
                const scale = Math.min(1, 480 / Math.max(width, height));
                return { width: width * scale, height: height * scale, scale };
              },
            });
            thumbnail = canvas.toDataURL("image/jpeg", 0.7);
          } catch (e) {
            console.warn("Thumbnail export failed:", e);
          }
        }

        await axios.post("/api/canvas", {
          projectId,
          elements: scene.elements,
          appState: scene.appState,
          files: scene.files,
          thumbnail,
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
      pendingScene.current = [elements, appState, files];
      if (saveTimer.current) clearTimeout(saveTimer.current);

      saveTimer.current = setTimeout(async () => {
        // Excalidraw fires onChange on selection/hover too — skip if the
        // actual scene content hasn't changed.
        const { getSceneVersion } = await import("@excalidraw/excalidraw");
        const version = getSceneVersion(elements);
        pendingScene.current = null;
        if (version === lastSavedVersion.current) return;
        lastSavedVersion.current = version;
        void saveCanvas(elements, appState, files);
      }, SAVE_DEBOUNCE_MS);
    },
    [saveCanvas],
  );

  useEffect(() => {
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      // flush an unsaved change so navigating away doesn't lose it
      if (pendingScene.current) {
        void saveCanvas(...pendingScene.current);
        pendingScene.current = null;
      }
    };
  }, [saveCanvas]);

  // Save-now handler for the header button — persists whatever is on the
  // canvas right now (same POST path as the debounced autosave).
  const saveNow = useCallback(async () => {
    if (!excalidrawApi) return;
    if (saveTimer.current) {
      clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }
    const elements = excalidrawApi.getSceneElements();
    const appState = excalidrawApi.getAppState();
    const files = excalidrawApi.getFiles();
    const { getSceneVersion } = await import("@excalidraw/excalidraw");
    lastSavedVersion.current = getSceneVersion(elements);
    pendingScene.current = null;
    await saveCanvas(elements, appState, files);
  }, [excalidrawApi, saveCanvas]);

  useEffect(() => {
    registerSave(saveNow);
    return () => registerSave(null);
  }, [registerSave, saveNow]);

  return (
    <div className="relative h-full w-full">
      <Excalidraw
        excalidrawAPI={setExcalidrawApi}
        initialData={initialData}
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
