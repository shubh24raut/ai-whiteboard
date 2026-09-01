import { BoardCard } from "@/components/custom/BoardCard";
import { DashboardBanner } from "@/components/custom/DashboardBanner";
import { EmptyState } from "@/components/custom/EmptyState";
import { getUserBoards } from "@/lib/getUserBoards";

async function DashboardPage() {
  const boards = await getUserBoards();

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <DashboardBanner />

      {boards.length === 0 ? (
        <EmptyState />
      ) : (
        <section className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium">All files</h2>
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
      )}
    </div>
  );
}

export default DashboardPage;
