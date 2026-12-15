import { AutoSaver, SaveRefusedError } from "@/lib/autoSaver";

const REQUEST_TIMEOUT_MS = 60_000; // a drawing with images on a slow connection
/** Answers that won't change by sending the same content again. */
const REFUSED = [400, 401, 403, 404, 413];

/**
 * Autosave that never overwrites someone else's newer copy.
 *
 * Every save says which stored version it started from. If the server has a
 * newer one, the saver stops in "conflict" until the person picks a copy.
 */
export class VersionedSaver<T> extends AutoSaver<T> {
  private sessionId = crypto.randomUUID();
  /** Version this tab last loaded or saved; 0 means nothing is stored yet. */
  version = 0;
  private newerVersion = 0;

  constructor(
    private options: {
      url: string;
      what: "doc" | "whiteboard";
      delayMs: number;
      toBody: (value: T) => object | Promise<object>;
      onSaved?: () => void;
    },
  ) {
    super((value) => this.sendValue(value), options.delayMs);
  }

  /** Conflict choice: replace the newer copy with the one in this tab. */
  keepMine() {
    this.version = this.newerVersion;
    return this.resume();
  }

  private async sendValue(value: T) {
    await this.post(await this.options.toBody(value));
    this.options.onSaved?.();
  }

  private async post(body: object, retried = false): Promise<void> {
    const { url, what } = this.options;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...body,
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
        return this.post(body, true);
      }
      this.newerVersion = current?.version ?? 0;
      throw new SaveRefusedError(`This ${what} was changed elsewhere`, true);
    }
    if (REFUSED.includes(res.status)) {
      throw new SaveRefusedError(
        data?.message ??
          (res.status === 413
            ? `This ${what} is too large to save.${what === "whiteboard" ? " Remove some images." : ""}`
            : `This ${what} can't be saved.`),
      );
    }
    throw new Error(`Saving the ${what} failed (${res.status})`);
  }
}
