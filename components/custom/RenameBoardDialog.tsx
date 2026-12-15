"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import type { BoardListItem } from "@/lib/getUserBoards";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateBoard } from "@/lib/updateBoard";

export function RenameBoardDialog({
  board,
  open,
  onOpenChange,
}: {
  board: Pick<BoardListItem, "name" | "projectId">;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        {/* mounted per opening, so it always starts from the current name */}
        <RenameForm board={board} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function RenameForm({
  board,
  onDone,
}: {
  board: Pick<BoardListItem, "name" | "projectId">;
  onDone: () => void;
}) {
  const router = useRouter();
  const [name, setName] = React.useState(board.name);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function rename(e: React.FormEvent) {
    e.preventDefault();
    if (name.trim() === board.name) return onDone();
    setSaving(true);
    const problem = await updateBoard(board.projectId, { name });
    setSaving(false);
    if (problem) return setError(problem);
    router.refresh();
    onDone();
  }

  return (
    <form onSubmit={rename} className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle>Rename board</DialogTitle>
      </DialogHeader>
      <div className="flex flex-col gap-2">
        <Label htmlFor="board-name">Name</Label>
        <Input
          id="board-name"
          value={name}
          maxLength={80}
          autoFocus
          onFocus={(e) => e.target.select()}
          aria-invalid={!!error}
          onChange={(e) => {
            setName(e.target.value);
            setError(null);
          }}
        />
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
      <DialogFooter>
        <DialogClose render={<Button type="button" variant="outline" />}>
          Cancel
        </DialogClose>
        <Button type="submit" disabled={saving || !name.trim()}>
          Rename
        </Button>
      </DialogFooter>
    </form>
  );
}
