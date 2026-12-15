import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { FileText, PenLine } from "lucide-react";

import type { BoardListItem } from "@/lib/getUserBoards";
import { BoardCardMenu } from "@/components/custom/BoardCardMenu";

export function BoardCard({ board }: { board: BoardListItem }) {
  return (
    <div className="group relative flex flex-col overflow-hidden rounded-xl border bg-card transition-colors hover:border-foreground/20">
      <div className="absolute right-2 top-2 z-10 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100">
        <BoardCardMenu board={board} />
      </div>

      {board.hasDoc && (
        <Link
          href={`/board/${board.projectId}?view=doc`}
          aria-label={`Open the doc for ${board.name}`}
          className="absolute left-2 top-2 z-10 inline-flex h-8 items-center gap-1.5 rounded-lg border bg-background px-2.5 text-xs font-medium outline-none transition-colors hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <FileText className="size-3.5" />
          Doc
        </Link>
      )}

      <Link href={`/board/${board.projectId}`} className="flex flex-col">
        {/* preview */}
        <div className="relative flex aspect-16/10 items-center justify-center overflow-hidden border-b bg-linear-to-br from-indigo-500/5 via-violet-500/5 to-sky-400/5">
          {board.thumbnail ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={board.thumbnail}
              alt={`${board.name} preview`}
              className="absolute inset-0 size-full bg-white object-cover"
            />
          ) : (
            <>
              <div
                aria-hidden
                className="absolute inset-0 opacity-60"
                style={{
                  backgroundImage:
                    "linear-gradient(to right, color-mix(in oklab, var(--foreground) 6%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in oklab, var(--foreground) 6%, transparent) 1px, transparent 1px)",
                  backgroundSize: "20px 20px",
                }}
              />
              <span className="relative flex size-10 items-center justify-center rounded-lg bg-background/80 text-muted-foreground ring-1 ring-border">
                <PenLine className="size-5" />
              </span>
            </>
          )}
        </div>

        {/* meta */}
        <div className="flex flex-col gap-1 p-4">
          <span className="truncate text-sm font-medium group-hover:text-foreground">
            {board.name}
          </span>
          <span className="text-xs text-muted-foreground">
            {board.role === "owner" ? (
              <>
                Created{" "}
                {formatDistanceToNow(new Date(board.createdAt), {
                  addSuffix: true,
                })}
              </>
            ) : (
              <>
                Shared by {board.ownerName ?? "someone"},{" "}
                {board.role === "editor" ? "can edit" : "view only"}
              </>
            )}
          </span>
        </div>
      </Link>
    </div>
  );
}
