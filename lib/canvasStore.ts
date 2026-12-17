import { toast } from "@/components/ui/toast";
import { shrinkImage } from "@/lib/shrinkImage";
import { VersionedSaver } from "@/lib/versionedSaver";

// Excalidraw's own types don't survive the JSON round trip, so these stay loose.
export type CanvasScene = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  elements: readonly any[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  appState: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  files: any;
};

type StoredFiles = Record<string, Parameters<typeof shrinkImage>[0]>;

const SAVE_DELAY_MS = 5000;
const LOAD_TIMEOUT_MS = 60_000;

/** Loads and saves one board's drawing. Kept for the life of the tab. */
export class CanvasStore {
  readonly saver: VersionedSaver<CanvasScene>;
  /** Smaller copies of images, by file id, so each is only made once. */
  private images = new Map<string, ReturnType<typeof shrinkImage>>();

  constructor(private projectId: string) {
    this.saver = new VersionedSaver({
      url: "/api/canvas",
      what: "whiteboard",
      delayMs: SAVE_DELAY_MS,
      toBody: async (scene) => {
        const { files, ...rest } = await toStored(scene);
        return { ...rest, files: await this.shrink(files), projectId };
      },
      onSaved: () => toast.add({ type: "success", title: "Canvas saved" }),
    });
  }

  private async shrink(files: StoredFiles) {
    const entries = Object.entries(files).map(async ([id, file]) => {
      if (!this.images.has(id)) this.images.set(id, shrinkImage(file));
      return [id, await this.images.get(id)!] as const;
    });
    return Object.fromEntries(await Promise.all(entries));
  }

  /** `hasDoc` is missing when unsaved changes in this tab are opened again. */
  async load(): Promise<
    Pick<CanvasScene, "elements" | "files"> & { hasDoc?: boolean }
  > {
    // A save from a moment ago may still be on its way.
    await this.saver.flush();
    if (this.saver.pending) return this.saver.pending;

    const res = await fetch(
      `/api/canvas?projectId=${encodeURIComponent(this.projectId)}`,
      { cache: "no-store", signal: AbortSignal.timeout(LOAD_TIMEOUT_MS) },
    );
    if (!res.ok) throw new Error(`Loading the canvas failed (${res.status})`);
    const { version, ...scene } = await res.json();
    this.saver.version = version;
    return scene;
  }
}

const stores = new Map<string, CanvasStore>();

export function getCanvasStore(projectId: string) {
  let store = stores.get(projectId);
  if (!store) {
    store = new CanvasStore(projectId);
    // Never keep per-person state in the server's memory during SSR.
    if (typeof window !== "undefined") stores.set(projectId, store);
  }
  return store;
}

/** What gets stored: the scene without per-person state, and a preview. */
async function toStored({ elements, appState, files }: CanvasScene) {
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

  return {
    elements: scene.elements,
    appState: scene.appState,
    files: (scene.files ?? {}) as StoredFiles,
    thumbnail,
  };
}
