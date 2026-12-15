import { BoardGrid } from "@/components/custom/BoardGrid";
import { DashboardBanner } from "@/components/custom/DashboardBanner";
import { EmptyState } from "@/components/custom/EmptyState";
import { getUserBoards } from "@/lib/getUserBoards";

async function DashboardPage() {
  const boards = (await getUserBoards()).filter((b) => !b.archivedAt);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <DashboardBanner />
      {boards.length === 0 ? (
        <EmptyState />
      ) : (
        <BoardGrid title="All files" boards={boards} />
      )}
    </div>
  );
}

export default DashboardPage;
