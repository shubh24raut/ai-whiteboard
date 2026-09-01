"use client";

import dynamic from "next/dynamic";
import "@excalidraw/excalidraw/index.css";
import { useRef, useState } from "react";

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

  const [excalidrawAPI, setExcalidrawAPI] = useState(null);

  const saveTimeRef = useRef<any>(null);

  function handleCanvasChange(elements: any, state: any, files: any) {
    // cancel timer if it exists
    if (saveTimeRef.current) {
      clearTimeout(saveTimeRef.current);
    }

    // set a new timer to save the canvas after 1 second of inactivity
    saveTimeRef.current = setTimeout(() => {
      console.log("Saving canvas...");
    }, 10000);
  }

  return (
    <div className="h-full w-full">
      <Excalidraw
        //@ts-ignore
        excalidrawAPI={(api) => setExcalidrawAPI(api)}
        onChange={handleCanvasChange}
      />
    </div>
  );
}

export default Whiteboard;
