import { notFound } from "next/navigation";

import {
  BoardCanvasProvider,
  BoardContent,
} from "@/components/custom/BoardCanvasProvider";
import { BoardHeader } from "@/components/custom/BoardHeader";
import { getBoardAccess } from "@/lib/getBoardAccess";

export default async function BoardLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  const access = await getBoardAccess(projectId);

  if (!access) notFound();
  const { board, canEdit, role } = access;

  return (
    <BoardCanvasProvider>
      <div className="flex h-svh flex-col">
        <BoardHeader
          board={{ name: board.name, projectId: board.projectId }}
          canShare={role === "owner" && canEdit}
          viewOnly={
            canEdit ? null : board.archivedAt ? "Archived" : "View only"
          }
        />
        <BoardContent>{children}</BoardContent>
      </div>
    </BoardCanvasProvider>
  );
}
