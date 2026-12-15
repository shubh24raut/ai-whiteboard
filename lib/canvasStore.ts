import axios from "axios";

import { toast } from "@/components/ui/toast";
import { AutoSaver, SaveRefusedError } from "@/lib/autoSaver";

// Excalidraw's own types don't survive the JSON round trip, so these stay loose.
export type CanvasScene = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  elements: readonly any[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  appState: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  files: any;
};

const SAVE_DELAY_MS = 5000;
const savers = new Map<string, AutoSaver<CanvasScene>>();

/** One autosaver per board for the life of the tab. */
export function getCanvasSaver(projectId: string) {
  let saver = savers.get(projectId);
  if (!saver) {
    saver = new AutoSaver(
      (scene) => sendCanvas(projectId, scene),
      SAVE_DELAY_MS,
    );
    // Never keep per-person state in the server's memory during SSR.
    if (typeof window !== "undefined") savers.set(projectId, saver);
  }
  return saver;
}

async function sendCanvas(
  projectId: string,
  { elements, appState, files }: CanvasScene,
) {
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

  try {
    await axios.post("/api/canvas", {
      projectId,
      elements: scene.elements,
      appState: scene.appState,
      files: scene.files,
      thumbnail,
    });
  } catch (err) {
    const res = axios.isAxiosError(err) ? err.response : undefined;
    if (res && [400, 401, 403, 404].includes(res.status)) {
      throw new SaveRefusedError(
        res.data?.message ?? "This drawing can't be saved",
      );
    }
    throw err;
  }

  toast.add({ type: "success", title: "Canvas saved" });
}
