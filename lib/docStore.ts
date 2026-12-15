import type { JSONContent } from "@tiptap/core";

import { AutoSaver, SaveRefusedError } from "@/lib/autoSaver";
import { getCanvasSaver } from "@/lib/canvasStore";

export type DocSnapshot = { title: string; content: JSONContent | null };
export type LoadedDoc = DocSnapshot & { hasDrawing: boolean };

const SAVE_DELAY_MS = 1500;
const REQUEST_TIMEOUT_MS = 20_000;

/** Loads and saves one board's doc. Kept for the life of the tab. */
export class DocStore {
  readonly saver = new AutoSaver<DocSnapshot>(
    (doc) => this.send(doc),
    SAVE_DELAY_MS,
  );
  private sessionId = crypto.randomUUID();
  /** Version this tab last loaded or saved; 0 means nothing is stored yet. */
  private version = 0;
  private newerVersion = 0;

  constructor(private projectId: string) {}

  async load(): Promise<LoadedDoc> {
    // Let saves from the view we came from land first, or we'd read old data.
    await Promise.all([
      this.saver.flush(),
      getCanvasSaver(this.projectId).flush(),
    ]);

    // Still unsaved (offline, or open elsewhere): what's in this tab wins.
    const unsaved = this.saver.pending;
    const res = await fetch(
      `/api/doc?projectId=${encodeURIComponent(this.projectId)}`,
      { cache: "no-store", signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) },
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
    this.version = doc.version;
    return doc;
  }

  /** Conflict choice: replace the newer copy with the one in this tab. */
  keepMine() {
    this.version = this.newerVersion;
    return this.saver.resume();
  }

  private async send(doc: DocSnapshot, retried = false): Promise<void> {
    const res = await fetch("/api/doc", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...doc,
        projectId: this.projectId,
        version: this.version,
        savedBy: this.sessionId,
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    const data = await res.json().catch(() => null);

    if (res.ok) {
      this.version = data.version;
      return;
    }
    if (res.status === 409) {
      const current = data?.current as
        { version: number; savedBy: string | null } | undefined;
      // An earlier save of ours went through but its reply got lost.
      if (!retried && (!current || current.savedBy === this.sessionId)) {
        this.version = current?.version ?? 0;
        return this.send(doc, true);
      }
      this.newerVersion = current?.version ?? 0;
      throw new SaveRefusedError("This doc was changed somewhere else", true);
    }
    if ([400, 401, 403, 404, 413].includes(res.status)) {
      throw new SaveRefusedError(data?.message ?? "This doc can't be saved");
    }
    throw new Error(`Saving the doc failed (${res.status})`);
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
