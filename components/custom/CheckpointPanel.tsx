"use client";

import * as React from "react";
import Image from "next/image";
import type { JSONContent } from "@tiptap/core";
import { History, Loader2, RotateCcw, Trash2 } from "lucide-react";

import { cn } from "@/lib/utils";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import { useBoardCanvas } from "@/components/custom/BoardCanvasProvider";
import { ReadOnlyDoc } from "@/components/custom/ReadOnlyDoc";
import { ReadOnlyWhiteboard } from "@/components/custom/ReadOnlyWhiteboard";
import { getCanvasStore } from "@/lib/canvasStore";
import { getDocStore } from "@/lib/docStore";

type Checkpoint = {
  id: number;
  kind: "manual" | "auto" | "restore";
  name: string | null;
  createdAt: string;
  thumbnail: string | null;
  author: string | null;
  canDelete: boolean;
};

type Content = {
  scene: { elements: unknown[]; files: Record<string, unknown> };
  doc: { title: string; content: JSONContent | null };
};

const KIND_TITLE = {
  manual: "Checkpoint",
  auto: "Automatic",
  restore: "Before restore",
};
const titleOf = (c: Checkpoint) => c.name ?? KIND_TITLE[c.kind];
const timeOf = (c: Checkpoint) =>
  new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(c.createdAt));

/** Throws an Error whose message can be shown as is. */
async function request<T>(
  path: string,
  method: "GET" | "POST" | "DELETE",
  data: { projectId: string } & Record<string, string | boolean>,
): Promise<T> {
  const inQuery = method !== "POST";
  const query = new URLSearchParams(data as Record<string, string>);
  const res = await fetch(
    `/api/checkpoints${path}${inQuery ? `?${query}` : ""}`,
    {
      method,
      headers: { "Content-Type": "application/json" },
      body: inQuery ? undefined : JSON.stringify(data),
    },
  ).catch(() => {
    throw new Error("Network error. Try again.");
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.message ?? "Please try again.");
  return body;
}

/** Checkpoints copy what is stored, so this tab's changes have to be in first. */
async function saveChanges(projectId: string) {
  for (const { saver } of [getCanvasStore(projectId), getDocStore(projectId)]) {
    // The second try covers changes made while the first was on its way.
    if (!(await saver.flush()) && !(await saver.flush())) {
      throw new Error(
        "Your latest changes aren't saved yet. Save them, then try again.",
      );
    }
  }
}

function Problem({ children }: { children: string | null }) {
  return children ? (
    <p role="alert" className="text-sm text-destructive">
      {children}
    </p>
  ) : null;
}

/** Saved versions of a board: make one, look at them, go back to one. */
export function CheckpointPanel({
  projectId,
  open,
  onOpenChange,
}: {
  projectId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="data-[side=right]:w-full data-[side=right]:sm:w-96">
        <SheetHeader className="pb-4">
          <SheetTitle>Checkpoints</SheetTitle>
          <SheetDescription>
            Saved versions of this board that you can go back to. One is also
            kept automatically each day you make changes.
          </SheetDescription>
        </SheetHeader>
        {/* mounted per opening, so it always shows the current list */}
        <Checkpoints projectId={projectId} close={() => onOpenChange(false)} />
      </SheetContent>
    </Sheet>
  );
}

function Checkpoints({
  projectId,
  close,
}: {
  projectId: string;
  close: () => void;
}) {
  const [list, setList] = React.useState<Checkpoint[] | null>(null);
  const [name, setName] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [opened, setOpened] = React.useState<Checkpoint | null>(null);
  const [deleting, setDeleting] = React.useState<Checkpoint | null>(null);

  const run = React.useCallback(async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }, []);

  const load = React.useCallback(async () => {
    const { checkpoints } = await request<{ checkpoints: Checkpoint[] }>(
      "",
      "GET",
      { projectId },
    );
    setList(checkpoints);
  }, [projectId]);

  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- shows it is loading
    void run(load);
  }, [run, load]);

  const save = () =>
    run(async () => {
      await saveChanges(projectId);
      await request("", "POST", { projectId, name });
      setName("");
      toast.add({ type: "success", title: "Checkpoint saved" });
      await load();
    });

  const remove = (checkpoint: Checkpoint) =>
    run(async () => {
      await request(`/${checkpoint.id}`, "DELETE", { projectId });
      setList((all) => (all ?? []).filter((c) => c.id !== checkpoint.id));
    });

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <form
        className="flex flex-col gap-2 border-b px-6 pb-5"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <Input
          aria-label="Checkpoint name (optional)"
          placeholder="Name (optional)"
          maxLength={80}
          className="max-md:h-11"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <Button type="submit" disabled={busy} className="max-md:h-11">
          {busy && list ? <Loader2 className="animate-spin" /> : <History />}
          Save checkpoint
        </Button>
        <Problem>{error}</Problem>
      </form>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
        {list === null ? (
          error ? (
            <Button
              variant="outline"
              className="mx-3 max-md:h-11"
              disabled={busy}
              onClick={() => void run(load)}
            >
              Try again
            </Button>
          ) : (
            <div
              role="status"
              aria-label="Loading checkpoints"
              className="flex flex-col gap-3 px-3"
            >
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          )
        ) : list.length === 0 ? (
          <p className="px-3 py-6 text-center text-muted-foreground">
            No checkpoints yet. Save one before a big change.
          </p>
        ) : (
          <ul className="flex flex-col gap-1">
            {list.map((c) => (
              <li key={c.id} className="flex items-center gap-1">
                <button
                  type="button"
                  className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-2 text-left outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  onClick={() => setOpened(c)}
                >
                  <span className="relative grid h-12 w-16 shrink-0 place-items-center overflow-hidden rounded-md border bg-white text-muted-foreground">
                    {c.thumbnail ? (
                      <Image
                        src={c.thumbnail}
                        alt=""
                        fill
                        unoptimized
                        className="object-contain"
                      />
                    ) : (
                      <History className="size-4" />
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-medium">
                      {titleOf(c)}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {timeOf(c)}
                      {c.author && ` · ${c.author}`}
                    </span>
                  </span>
                </button>
                {c.canDelete && (
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="text-muted-foreground max-md:size-11"
                    disabled={busy}
                    aria-label={`Delete ${titleOf(c)}, ${timeOf(c)}`}
                    onClick={() => setDeleting(c)}
                  >
                    <Trash2 />
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <Dialog
        open={!!opened}
        onOpenChange={(next) => {
          if (!next) setOpened(null);
        }}
      >
        <DialogContent className="flex h-[calc(100svh-2rem)] flex-col gap-4 sm:max-w-5xl">
          {opened && (
            <Preview
              projectId={projectId}
              checkpoint={opened}
              onRestored={close}
            />
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={!!deleting}
        onOpenChange={(next) => {
          if (!next) setDeleting(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this checkpoint?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleting && `“${titleOf(deleting)}”, ${timeOf(deleting)}. `}
              The board itself doesn&apos;t change. This can&apos;t be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (deleting) void remove(deleting);
                setDeleting(null);
              }}
            >
              <Trash2 />
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

const VIEWS = [
  { value: "drawing", label: "Whiteboard" },
  { value: "doc", label: "Doc" },
] as const;

function Preview({
  projectId,
  checkpoint,
  onRestored,
}: {
  projectId: string;
  checkpoint: Checkpoint;
  onRestored: () => void;
}) {
  const { reopen } = useBoardCanvas();
  const [content, setContent] = React.useState<Content | null>(null);
  const [view, setView] = React.useState<"drawing" | "doc">("drawing");
  const [parts, setParts] = React.useState({ drawing: true, doc: true });
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [attempt, setAttempt] = React.useState(0);

  React.useEffect(() => {
    let cancelled = false;
    request<Content>(`/${checkpoint.id}`, "GET", { projectId })
      .then((loaded) => !cancelled && setContent(loaded))
      .catch((err: Error) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, [projectId, checkpoint.id, attempt]);

  async function restore() {
    setBusy(true);
    setError(null);
    try {
      await saveChanges(projectId);
      await request(`/${checkpoint.id}`, "POST", { projectId, ...parts });
      // The open view still shows the old content; it must not be saved again.
      getCanvasStore(projectId).saver.discard();
      getDocStore(projectId).saver.discard();
      reopen();
      toast.add({
        type: "success",
        title: "Checkpoint restored",
        description: "A copy of the board from before is in Checkpoints.",
      });
      onRestored();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <>
      <DialogHeader className="pr-10">
        <DialogTitle className="truncate">{titleOf(checkpoint)}</DialogTitle>
        <DialogDescription>{timeOf(checkpoint)}</DialogDescription>
      </DialogHeader>

      <div className="flex gap-0.5 self-start rounded-lg border bg-muted/50 p-0.5">
        {VIEWS.map((v) => (
          <button
            key={v.value}
            type="button"
            aria-pressed={view === v.value}
            onClick={() => setView(v.value)}
            className={cn(
              "rounded-md px-3 py-1 font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 max-md:h-10",
              view === v.value
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {v.label}
          </button>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-hidden rounded-xl border bg-background">
        {content ? (
          view === "drawing" ? (
            <ReadOnlyWhiteboard scene={content.scene} />
          ) : (
            <ReadOnlyDoc {...content.doc} />
          )
        ) : error ? (
          <div className="grid h-full place-items-center">
            <Button
              variant="outline"
              className="max-md:h-11"
              onClick={() => {
                setError(null);
                setAttempt((n) => n + 1);
              }}
            >
              Try again
            </Button>
          </div>
        ) : (
          <Skeleton
            role="status"
            aria-label="Loading checkpoint"
            className="h-full w-full"
          />
        )}
      </div>

      <Problem>{error}</Problem>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <fieldset className="flex items-center gap-5" disabled={busy}>
          <legend className="sr-only">What to restore</legend>
          {VIEWS.map((v) => (
            <label
              key={v.value}
              className="flex items-center gap-2 max-md:min-h-11"
            >
              <Checkbox
                checked={parts[v.value]}
                onCheckedChange={(on) =>
                  setParts((p) => ({ ...p, [v.value]: on }))
                }
              />
              {v.label}
            </label>
          ))}
        </fieldset>
        <p className="min-w-52 flex-1 text-xs text-muted-foreground">
          Replaces what is on the board now. A copy of it is saved first.
        </p>
        <Button
          className="max-md:h-11 max-md:w-full"
          disabled={!content || busy || (!parts.drawing && !parts.doc)}
          onClick={() => void restore()}
        >
          {busy ? <Loader2 className="animate-spin" /> : <RotateCcw />}
          Restore
        </Button>
      </div>
    </>
  );
}
