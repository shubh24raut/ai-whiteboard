import type { Metadata } from "next";

import { BoardGrid } from "@/components/custom/BoardGrid";
import { PageHeading } from "@/components/custom/PageHeading";
import { getSharedBoards } from "@/lib/getSharedBoards";
import { getUserBoards } from "@/lib/getUserBoards";

export const metadata: Metadata = { title: "Shared" };

export default async function SharedPage() {
  const [withMe, mine] = await Promise.all([
    getSharedBoards(),
    getUserBoards(),
  ]);
  const byMe = mine.filter((b) => b.isShared && !b.archivedAt);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-8">
      <PageHeading title="Shared" />
      {withMe.length === 0 && byMe.length === 0 ? (
        <p className="rounded-2xl border border-dashed px-6 py-16 text-center text-sm text-muted-foreground">
          Nothing is shared yet. To share a board, open its menu in All Files
          and choose Share. Boards other people invite you to appear here too.
        </p>
      ) : (
        <>
          {withMe.length > 0 && (
            <BoardGrid title="Shared with me" boards={withMe} />
          )}
          {byMe.length > 0 && <BoardGrid title="Shared by me" boards={byMe} />}
        </>
      )}
    </div>
  );
}
