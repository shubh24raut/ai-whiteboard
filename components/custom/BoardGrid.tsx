import { BoardCard } from "@/components/custom/BoardCard";
import type { BoardListItem } from "@/lib/getUserBoards";

export function BoardGrid({
  title,
  boards,
}: {
  title: string;
  boards: BoardListItem[];
}) {
  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-medium">{title}</h2>
        <span className="text-xs text-muted-foreground">
          {boards.length} {boards.length === 1 ? "board" : "boards"}
        </span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {boards.map((board) => (
          <BoardCard key={board.projectId} board={board} />
        ))}
      </div>
    </section>
  );
}
