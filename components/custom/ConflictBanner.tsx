"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";
import type { VersionedSaver } from "@/lib/versionedSaver";

/** Asks which copy to keep after someone saved a newer one elsewhere. */
export function ConflictBanner<T>({
  what,
  saver,
  busy = false,
  onReload,
}: {
  what: "doc" | "whiteboard";
  saver: VersionedSaver<T>;
  busy?: boolean;
  onReload: () => void;
}) {
  const status = React.useSyncExternalStore(
    saver.subscribe,
    saver.getStatus,
    saver.getStatus,
  );
  if (status !== "conflict") return null;

  return (
    <div
      role="alert"
      className="flex shrink-0 flex-wrap items-center justify-center gap-x-4 gap-y-2 border-b bg-muted px-4 py-2 text-sm"
    >
      <span>
        This {what} was changed by someone else or in another tab. Which copy do
        you want?
      </span>
      <span className="flex gap-2">
        <Button
          size="sm"
          variant="outline"
          className="max-md:h-11"
          disabled={busy}
          onClick={() => {
            saver.discard();
            onReload();
          }}
        >
          Load the other copy
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="max-md:h-11"
          onClick={() => void saver.keepMine()}
        >
          Keep this copy
        </Button>
      </span>
    </div>
  );
}
