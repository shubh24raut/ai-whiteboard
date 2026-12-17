"use client";

import dynamic from "next/dynamic";
import "@excalidraw/excalidraw/index.css";
import "./whiteboard-theme.css";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTheme } from "next-themes";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";

import { AiButton } from "@/components/custom/AiButton";
import { AiSidebar } from "@/components/custom/AiSidebar";
import { useBoardCanvas } from "@/components/custom/BoardCanvasProvider";
import { ConflictBanner } from "@/components/custom/ConflictBanner";
import { LoadError } from "@/components/custom/LoadError";
import { useBoardLists } from "@/hooks/use-board-lists";
import { getCanvasStore, type CanvasScene } from "@/lib/canvasStore";
import { getDocStore } from "@/lib/docStore";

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
  const [store] = useState(() => getCanvasStore(projectId));
  const { saver } = store;
  const [aiOpen, setAiOpen] = useState(false);
  const [excalidrawApi, setExcalidrawApi] =
    useState<ExcalidrawImperativeAPI | null>(null);
  const [canvasArea, setCanvasArea] = useState<HTMLDivElement | null>(null);
  useBoardLists(canvasArea, excalidrawApi);

  const [attempt, setAttempt] = useState(0);
  const [loadFailed, setLoadFailed] = useState(false);
  const [scene, setScene] = useState<Pick<
    CanvasScene,
    "elements" | "files"
  > | null>(null);
  const [hasDoc, setHasDoc] = useState(false);
  const getVersion = useRef<GetSceneVersion | null>(null);
  const lastVersion = useRef<number | null>(null);

  // Load the saved scene. The canvas is only shown, and saving only switched
  // on, once this succeeds: an empty canvas must never overwrite a drawing.
  useEffect(() => {
    let cancelled = false;

    (async () => {
      const { getSceneVersion } = await import("@excalidraw/excalidraw");
      // Text just written in the doc view has to count for AI here.
      await getDocStore(projectId).saver.flush();
      const stored = await store.load();
      if (cancelled) return;

      const elements = (stored.elements ?? []) as CanvasScene["elements"];
      getVersion.current = getSceneVersion;
      // Excalidraw fires onChange right after applying initialData; knowing
      // this version keeps that from being saved as a change.
      lastVersion.current = getSceneVersion(elements);
      setHasDoc(stored.hasDoc ?? false);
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
  }, [projectId, store, saver, attachSaver, attempt]);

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

  function reload() {
    setScene(null);
    setLoadFailed(false);
    setAttempt((n) => n + 1);
  }

  if (loadFailed) return <LoadError what="whiteboard" onRetry={reload} />;
  if (!scene) return <CanvasLoading />;

  return (
    <div className="flex h-full w-full flex-col">
      <ConflictBanner what="whiteboard" saver={saver} onReload={reload} />
      <div ref={setCanvasArea} className="relative min-h-0 flex-1">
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
          projectId={projectId}
          hasDoc={hasDoc}
          open={aiOpen}
          onClose={() => setAiOpen(false)}
          excalidrawApi={excalidrawApi}
        />
      </div>
    </div>
  );
}

export default Whiteboard;
