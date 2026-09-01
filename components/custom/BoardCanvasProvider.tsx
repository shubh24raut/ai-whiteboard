"use client";

import * as React from "react";

type SaveFn = () => Promise<void>;

type BoardCanvasCtx = {
  /** The canvas registers the function that persists its current scene. */
  registerSave: (fn: SaveFn | null) => void;
  /** Trigger a save from anywhere (e.g. the header button). No-ops if nothing registered. */
  save: SaveFn;
  /** True while a save triggered through `save()` is in flight. */
  saving: boolean;
  /** Whether a save handler is currently registered. */
  canSave: boolean;
};

const Ctx = React.createContext<BoardCanvasCtx | null>(null);

export function BoardCanvasProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const saveRef = React.useRef<SaveFn | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [canSave, setCanSave] = React.useState(false);

  const registerSave = React.useCallback((fn: SaveFn | null) => {
    saveRef.current = fn;
    setCanSave(!!fn);
  }, []);

  const save = React.useCallback(async () => {
    if (!saveRef.current || saving) return;
    setSaving(true);
    try {
      await saveRef.current();
    } finally {
      setSaving(false);
    }
  }, [saving]);

  const value = React.useMemo(
    () => ({ registerSave, save, saving, canSave }),
    [registerSave, save, saving, canSave],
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
