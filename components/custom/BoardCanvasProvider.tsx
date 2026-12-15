"use client";

import * as React from "react";

import type { AutoSaver, SaveStatus } from "@/lib/autoSaver";

// The header only needs the status and "save now", whatever is being saved.
type AnySaver = Pick<
  AutoSaver<unknown>,
  "flush" | "subscribe" | "getStatus" | "message"
>;

type BoardCanvasCtx = {
  /** The open view attaches its autosaver once its content has loaded. */
  attachSaver: (saver: AnySaver | null) => void;
  /** Save now (e.g. the header button). No-ops if nothing is attached. */
  save: () => Promise<void>;
  canSave: boolean;
  status: SaveStatus;
  /** Reason the last save was refused, if the server gave one. */
  message: string | null;
};

const Ctx = React.createContext<BoardCanvasCtx | null>(null);

const noSubscription = () => () => {};
const idle = (): SaveStatus => "idle";

export function BoardCanvasProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [saver, attachSaver] = React.useState<AnySaver | null>(null);

  const status = React.useSyncExternalStore(
    saver?.subscribe ?? noSubscription,
    saver?.getStatus ?? idle,
    idle,
  );
  const message = saver?.message ?? null;

  const save = React.useCallback(async () => {
    await saver?.flush();
  }, [saver]);

  const value = React.useMemo(
    () => ({ attachSaver, save, canSave: !!saver, status, message }),
    [save, saver, status, message],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useBoardCanvas() {
  const ctx = React.useContext(Ctx);
  if (!ctx) {
    throw new Error("useBoardCanvas must be used within <BoardCanvasProvider>");
  }
  return ctx;
}
