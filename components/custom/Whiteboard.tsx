"use client";

import dynamic from "next/dynamic";
import "@excalidraw/excalidraw/index.css";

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

function Whiteboard({ projectId }: { projectId: string }) {
  void projectId; // TODO: load / persist scene for this board
  return (
    <div className="h-full w-full">
      <Excalidraw />
    </div>
  );
}

export default Whiteboard;
