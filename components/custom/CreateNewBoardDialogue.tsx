"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, PencilRuler, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/components/ui/toast";

export type CreatedBoard = {
  id: number;
  projectId: string;
  userId: number;
  name: string;
  createdAt: string;
};

type CreateNewBoardDialogueProps = {
  /** Custom trigger element. Falls back to a "Create New Whiteboard" button. */
  trigger?: React.ReactElement;
  triggerLabel?: string;
  triggerClassName?: string;
  /** Called after a board is successfully created. */
  onCreated?: (board: CreatedBoard) => void;
};

const MIN_NAME_LENGTH = 3;
const MAX_NAME_LENGTH = 80;

function CreateNewBoardDialogue({
  trigger,
  triggerLabel = "Create New Whiteboard",
  triggerClassName,
  onCreated,
}: CreateNewBoardDialogueProps) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [name, setName] = React.useState("");
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const trimmed = name.trim();
  const isValid = trimmed.length >= MIN_NAME_LENGTH;

  function resetForm() {
    setName("");
    setError(null);
  }

  async function handleCreate() {
    if (!isValid || isSubmitting) return;

    setIsSubmitting(true);
    setError(null);

    // Mint the id on the client so navigation can happen against a known route.
    const projectId = crypto.randomUUID();

    try {
      const res = await fetch("/api/boards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed, projectId }),
      });

      const data = (await res.json().catch(() => null)) as {
        message?: string;
        board?: CreatedBoard;
      } | null;

      if (!res.ok || !data?.board) {
        const message =
          data?.message ?? "Couldn't create the board. Please try again.";
        setError(message);
        toast.add({
          type: "error",
          title: "Failed to create board",
          description: message,
        });
        return;
      }

      toast.add({
        type: "success",
        title: "Board created",
        description: `"${data.board.name}" is ready.`,
      });

      setOpen(false);
      resetForm();
      onCreated?.(data.board);
      // Invalidate the cached /dashboard RSC payload so navigating back
      // (or forward to the list) shows the new board, then open it.
      router.refresh();
      router.push(`/dashboard/board/${data.board.projectId}`);
    } catch {
      const message = "Network error. Check your connection and try again.";
      setError(message);
      toast.add({
        type: "error",
        title: "Failed to create board",
        description: message,
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        // Don't let the dialog close while a request is in flight.
        if (isSubmitting) return;
        setOpen(next);
        if (!next) resetForm();
      }}
    >
      <DialogTrigger
        render={
          trigger ?? (
            <Button size="lg" className={triggerClassName ?? "gap-2"}>
              <Plus className="size-4" />
              {triggerLabel}
            </Button>
          )
        }
      />

      <DialogContent
        showCloseButton={false}
        className="w-[calc(100vw-2rem)] gap-0 p-0 sm:w-full"
        style={{ maxWidth: "30rem" }}
      >
        <DialogHeader className="flex-row items-center gap-3 border-b border-border/70 p-5">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-border">
            <PencilRuler className="size-5" />
          </span>
          <div className="flex flex-col gap-1">
            <DialogTitle>Create a new whiteboard</DialogTitle>
            <DialogDescription>
              Give it a name to get started — you can rename it later.
            </DialogDescription>
          </div>
        </DialogHeader>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleCreate();
          }}
        >
          <div className="flex flex-col gap-4 p-5">
            <div className="flex flex-col gap-2">
              <Label htmlFor="board-name">Board name</Label>
              <Input
                id="board-name"
                autoFocus
                placeholder="e.g. Product onboarding flow"
                value={name}
                maxLength={MAX_NAME_LENGTH}
                disabled={isSubmitting}
                aria-invalid={!!error}
                onChange={(e) => {
                  setName(e.target.value);
                  if (error) setError(null);
                }}
              />
              {error ? (
                <p className="text-xs text-destructive">{error}</p>
              ) : (
                <p className="text-xs text-muted-foreground">
                  At least {MIN_NAME_LENGTH} characters.
                </p>
              )}
            </div>
          </div>

          <DialogFooter className="border-t border-border/70 p-4">
            <DialogClose
              render={
                <Button
                  type="button"
                  variant="outline"
                  disabled={isSubmitting}
                />
              }
            >
              Cancel
            </DialogClose>
            <Button
              type="submit"
              disabled={!isValid || isSubmitting}
              className="gap-2"
            >
              {isSubmitting ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Plus className="size-4" />
              )}
              {isSubmitting ? "Creating…" : "Create board"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default CreateNewBoardDialogue;
