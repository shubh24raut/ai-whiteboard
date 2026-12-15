"use client";

import dynamic from "next/dynamic";
import "@excalidraw/excalidraw/index.css";
import "./whiteboard-theme.css";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTheme } from "next-themes";
import axios from "axios";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";

import { AiButton } from "@/components/custom/AiButton";
import { AiSidebar } from "@/components/custom/AiSidebar";
import { useBoardCanvas } from "@/components/custom/BoardCanvasProvider";
import { LoadError } from "@/components/custom/LoadError";
import { getCanvasSaver, type CanvasScene } from "@/lib/canvasStore";

// Excalidraw accesses `window` on import, so it can't be server-rendered.
const Excalidraw = dynamic(
  () => import("@excalidraw/excalidraw").then((m) => m.Excalidraw),
  {
    ssr: false,
    loading: () => <CanvasLoading />,
  },
);

function CanvasLoading() {
  return (
    <div className="grid h-full place-items-center text-sm text-muted-foreground">
      Loading canvas…
    </div>
  );
}

type GetSceneVersion = typeof import("@excalidraw/excalidraw").getSceneVersion;

function Whiteboard({ projectId }: { projectId: string }) {
  const { resolvedTheme } = useTheme();
  const { attachSaver } = useBoardCanvas();
  const [saver] = useState(() => getCanvasSaver(projectId));
  const [aiOpen, setAiOpen] = useState(false);
  const [excalidrawApi, setExcalidrawApi] =
    useState<ExcalidrawImperativeAPI | null>(null);

  const [attempt, setAttempt] = useState(0);
  const [loadFailed, setLoadFailed] = useState(false);
  const [scene, setScene] = useState<Pick<
    CanvasScene,
    "elements" | "files"
  > | null>(null);
  const getVersion = useRef<GetSceneVersion | null>(null);
  const lastVersion = useRef<number | null>(null);

  // Load the saved scene. The canvas is only shown, and saving only switched
  // on, once this succeeds: an empty canvas must never overwrite a drawing.
  useEffect(() => {
    let cancelled = false;

    (async () => {
      const { getSceneVersion } = await import("@excalidraw/excalidraw");
      // A save from a moment ago may still be on its way.
      await saver.flush();
      const unsaved = saver.pending;
      const stored =
        unsaved ??
        (await axios.get("/api/canvas", { params: { projectId } })).data.canvas;
      if (cancelled) return;

      const elements = (stored.elements ?? []) as CanvasScene["elements"];
      getVersion.current = getSceneVersion;
      // Excalidraw fires onChange right after applying initialData; knowing
      // this version keeps that from being saved as a change.
      lastVersion.current = getSceneVersion(elements);
      setScene({ elements, files: stored.files ?? {} });
      attachSaver(saver);
    })().catch((err) => {
      if (cancelled) return;
      console.error("Failed to load canvas:", err);
      setLoadFailed(true);
    });

    return () => {
      cancelled = true;
      attachSaver(null);
      void saver.flush(); // don't wait for the pause when leaving the view
    };
  }, [projectId, saver, attachSaver, attempt]);

  const handleCanvasChange = useCallback(
    (
      elements: CanvasScene["elements"],
      appState: CanvasScene["appState"],
      files: CanvasScene["files"],
    ) => {
      if (!getVersion.current) return;
      // onChange also fires on selection and hover; only real edits count.
      const version = getVersion.current(elements);
      if (version === lastVersion.current) return;
      lastVersion.current = version;
      saver.queue({ elements, appState, files });
    },
    [saver],
  );

  if (loadFailed) {
    return (
      <LoadError
        what="whiteboard"
        onRetry={() => {
          setLoadFailed(false);
          setAttempt((n) => n + 1);
        }}
      />
    );
  }
  if (!scene) return <CanvasLoading />;

  return (
    <div className="relative h-full w-full">
      <Excalidraw
        excalidrawAPI={setExcalidrawApi}
        initialData={{ ...scene, scrollToContent: true }}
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
