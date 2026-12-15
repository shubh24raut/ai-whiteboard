export type SaveStatus =
  | "idle"
  | "saving" // there are changes on their way to the server
  | "saved"
  | "retrying" // the last attempt failed; another is scheduled
  | "failed" // the server refused this content; retrying it won't help
  | "conflict"; // a newer copy exists; waiting for the person to choose

/** Thrown by `send` when retrying the same content is pointless. */
export class SaveRefusedError extends Error {
  constructor(
    message: string,
    readonly conflict = false,
  ) {
    super(message);
  }
}

const RETRY_DELAYS_MS = [2_000, 5_000, 10_000, 30_000];

/**
 * Debounced autosave for one document or canvas.
 *
 * It lives outside React on purpose: switching views unmounts the editor, but
 * a failed save must keep retrying, and reopening the editor must see the
 * newest content instead of racing the save that is still in flight.
 */
export class AutoSaver<T> {
  status: SaveStatus = "idle";
  /** Why the server refused the content, when status is "failed". */
  message: string | null = null;

  private unsaved: { value: T } | null = null;
  private sending: { value: T } | null = null;
  private running: Promise<boolean> | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private firstChangeAt = 0;
  private failures = 0;
  private listeners = new Set<() => void>();

  constructor(
    private send: (value: T) => Promise<void>,
    private delayMs: number,
    private maxWaitMs = 15_000,
  ) {}

  /** The newest content the server hasn't confirmed yet. */
  get pending(): T | null {
    return (this.unsaved ?? this.sending)?.value ?? null;
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getStatus = () => this.status;

  /** Record a change; it is saved after a short pause. */
  queue(value: T) {
    if (!this.unsaved) this.firstChangeAt = Date.now();
    this.unsaved = { value };
    this.guardTab(true);

    // A conflict waits for the person; a retry already has its own timer.
    if (this.status === "conflict" || this.status === "retrying") return;
    this.setStatus("saving");
    if (this.running) return; // rescheduled when the current save finishes
    const waited = Date.now() - this.firstChangeAt;
    this.schedule(Math.min(this.delayMs, Math.max(0, this.maxWaitMs - waited)));
  }

  /** Save now. Resolves to true once everything is stored. */
  async flush(): Promise<boolean> {
    if (this.running) await this.running;
    if (this.status === "conflict") return false;
    if (!this.unsaved) {
      if (this.status !== "idle") this.setStatus("saved");
      return true;
    }
    // Another caller may have started while we waited.
    this.running ??= this.run();
    return this.running;
  }

  /** Forget unsaved changes (the person chose the stored copy). */
  discard() {
    this.clearTimer();
    this.unsaved = null;
    this.failures = 0;
    this.guardTab(false);
    this.setStatus("idle");
  }

  /** Leave the conflict state and save what we have. */
  resume() {
    if (this.status === "conflict") this.status = "saving";
    return this.flush();
  }

  private async run(): Promise<boolean> {
    const item = this.unsaved!;
    this.clearTimer();
    this.sending = item;
    this.unsaved = null;
    this.setStatus("saving");

    try {
      await this.send(item.value);
    } catch (err) {
      this.unsaved ??= item; // keep newer changes if there are any
      this.sending = null;
      this.running = null;
      if (err instanceof SaveRefusedError) {
        this.setStatus(err.conflict ? "conflict" : "failed", err.message);
      } else {
        const delay =
          RETRY_DELAYS_MS[Math.min(this.failures, RETRY_DELAYS_MS.length - 1)];
        this.failures += 1;
        this.setStatus("retrying");
        this.schedule(delay);
      }
      return false;
    }

    this.sending = null;
    this.running = null;
    this.failures = 0;
    if (this.unsaved) {
      this.firstChangeAt = Date.now();
      this.schedule(this.delayMs);
      return false;
    }
    this.guardTab(false);
    this.setStatus("saved");
    return true;
  }

  private schedule(ms: number) {
    this.clearTimer();
    this.timer = setTimeout(() => void this.flush(), ms);
  }

  private clearTimer() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  private setStatus(status: SaveStatus, message: string | null = null) {
    this.status = status;
    this.message = message;
    this.listeners.forEach((listener) => listener());
  }

  // While something is unsaved: warn before the tab closes, save when it is
  // hidden (phones often never fire beforeunload), retry when back online.
  private guardTab(on: boolean) {
    const method = on ? "addEventListener" : "removeEventListener";
    window[method]("beforeunload", this.warn);
    window[method]("online", this.saveSoon);
    document[method]("visibilitychange", this.saveSoon);
  }

  private warn = (event: Event) => event.preventDefault();
  private saveSoon = () => void this.flush();
}
