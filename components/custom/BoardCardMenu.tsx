"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Archive,
  ArchiveRestore,
  Loader2,
  LogOut,
  MoreHorizontal,
  Pencil,
  Share2,
  SquareArrowOutUpRight,
  Trash2,
} from "lucide-react";

import type { BoardListItem } from "@/lib/getUserBoards";
import { Button } from "@/components/ui/button";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "@/components/ui/toast";
import { RenameBoardDialog } from "@/components/custom/RenameBoardDialog";
import { ShareDialog } from "@/components/custom/ShareDialog";
import { updateBoard } from "@/lib/updateBoard";

export function BoardCardMenu({ board }: { board: BoardListItem }) {
  const router = useRouter();
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [renameOpen, setRenameOpen] = React.useState(false);
  const [shareOpen, setShareOpen] = React.useState(false);
  const isOwner = board.role === "owner";

  async function leave() {
    const res = await fetch(
      `/api/share?projectId=${encodeURIComponent(board.projectId)}`,
      { method: "DELETE" },
    ).catch(() => null);
    if (!res?.ok) {
      toast.add({
        type: "error",
        title: "Couldn't leave board",
        description: "Please try again.",
      });
      return;
    }
    toast.add({ type: "success", title: `You left "${board.name}"` });
    router.refresh();
  }

  async function setArchived(archived: boolean) {
    const error = await updateBoard(board.projectId, { archived });
    if (error) {
      toast.add({
        type: "error",
        title: archived ? "Couldn't archive board" : "Couldn't restore board",
        description: error,
      });
      return;
    }
    toast.add({
      type: "success",
      title: `"${board.name}" ${archived ? "archived" : "restored"}`,
    });
    router.refresh();
  }

  async function handleDelete() {
    setIsDeleting(true);
    try {
      const res = await fetch(
        `/api/boards?projectId=${encodeURIComponent(board.projectId)}`,
        { method: "DELETE" },
      );
      const data = (await res.json().catch(() => null)) as {
        message?: string;
      } | null;

      if (!res.ok) {
        toast.add({
          type: "error",
          title: "Couldn't delete board",
          description: data?.message ?? "Please try again.",
        });
        return;
      }

      toast.add({ type: "success", title: `"${board.name}" deleted` });
      setConfirmOpen(false);
      router.refresh();
    } catch {
      toast.add({
        type: "error",
        title: "Couldn't delete board",
        description: "Network error. Try again.",
      });
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Board options"
              className="border bg-background/80 backdrop-blur"
            />
          }
        >
          <MoreHorizontal className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-40">
          <DropdownMenuItem
            onClick={() => router.push(`/board/${board.projectId}`)}
          >
            <SquareArrowOutUpRight className="size-4" />
            Open
          </DropdownMenuItem>
          {!isOwner ? (
            <DropdownMenuItem onClick={() => void leave()}>
              <LogOut className="size-4" />
              Leave board
            </DropdownMenuItem>
          ) : board.archivedAt ? (
            <DropdownMenuItem onClick={() => void setArchived(false)}>
              <ArchiveRestore className="size-4" />
              Restore
            </DropdownMenuItem>
          ) : (
            <>
              <DropdownMenuItem onClick={() => setShareOpen(true)}>
                <Share2 className="size-4" />
                Share
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setRenameOpen(true)}>
                <Pencil className="size-4" />
                Rename
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => void setArchived(true)}>
                <Archive className="size-4" />
                Archive
              </DropdownMenuItem>
            </>
          )}
          {isOwner && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                onClick={() => setConfirmOpen(true)}
              >
                <Trash2 className="size-4" />
                Delete board
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <ShareDialog board={board} open={shareOpen} onOpenChange={setShareOpen} />
      <RenameBoardDialog
        board={board}
        open={renameOpen}
        onOpenChange={setRenameOpen}
      />

      <AlertDialog
        open={confirmOpen}
        onOpenChange={(next) => {
          if (isDeleting) return;
          setConfirmOpen(next);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{board.name}”?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently deletes the whiteboard and its doc. This
              can&apos;t be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={isDeleting}
              onClick={(e) => {
                e.preventDefault();
                handleDelete();
              }}
              className="gap-2"
            >
              {isDeleting ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Trash2 className="size-4" />
              )}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
