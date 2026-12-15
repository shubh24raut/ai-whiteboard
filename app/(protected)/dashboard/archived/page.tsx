import type { Metadata } from "next";

import { BoardGrid } from "@/components/custom/BoardGrid";
import { PageHeading } from "@/components/custom/PageHeading";
import { getUserBoards } from "@/lib/getUserBoards";

export const metadata: Metadata = { title: "Archived" };

export default async function ArchivedPage() {
  const boards = (await getUserBoards()).filter((b) => b.archivedAt);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <PageHeading title="Archived">
        Only you can see archived boards, and nobody can change them. Restore a
        board to work on it again.
      </PageHeading>
      {boards.length === 0 ? (
        <p className="rounded-2xl border border-dashed px-6 py-16 text-center text-sm text-muted-foreground">
          Nothing here yet. To archive a board, open its menu in All Files and
          choose Archive.
        </p>
      ) : (
        <BoardGrid title="Archived boards" boards={boards} />
      )}
    </div>
  );
}
