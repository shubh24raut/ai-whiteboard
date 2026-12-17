import type { JSONContent } from "@tiptap/core";

import { getCanvasStore } from "@/lib/canvasStore";
import { VersionedSaver } from "@/lib/versionedSaver";

export type DocSnapshot = { title: string; content: JSONContent | null };
/** `hasDrawing`: the whiteboard has text that a doc can be based on. */
export type LoadedDoc = DocSnapshot & { hasDrawing: boolean };

const SAVE_DELAY_MS = 1500;
const LOAD_TIMEOUT_MS = 20_000;

/** Loads and saves one board's doc. Kept for the life of the tab. */
export class DocStore {
  readonly saver: VersionedSaver<DocSnapshot>;

  constructor(private projectId: string) {
    this.saver = new VersionedSaver({
      url: "/api/doc",
      what: "doc",
      delayMs: SAVE_DELAY_MS,
      toBody: (doc) => ({ ...doc, projectId }),
    });
  }

  async load(): Promise<LoadedDoc> {
    // Let saves from the view we came from land first, or we'd read old data.
    await Promise.all([
      this.saver.flush(),
      getCanvasStore(this.projectId).saver.flush(),
    ]);

    // Still unsaved (offline, or open elsewhere): what's in this tab wins.
    const unsaved = this.saver.pending;
    const res = await fetch(
      `/api/doc?projectId=${encodeURIComponent(this.projectId)}`,
      { cache: "no-store", signal: AbortSignal.timeout(LOAD_TIMEOUT_MS) },
    ).catch((err) => {
      if (unsaved) return null;
      throw err;
    });
    if (unsaved) {
      const hasDrawing = res?.ok ? !!(await res.json()).hasDrawing : false;
      return { ...unsaved, hasDrawing };
    }
    if (!res?.ok) throw new Error(`Loading the doc failed (${res?.status})`);

    const doc = (await res.json()) as LoadedDoc & { version: number };
    this.saver.version = doc.version;
    return doc;
  }
}

const stores = new Map<string, DocStore>();

export function getDocStore(projectId: string) {
  let store = stores.get(projectId);
  if (!store) {
    store = new DocStore(projectId);
    if (typeof window !== "undefined") stores.set(projectId, store);
  }
  return store;
}
