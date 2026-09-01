import { notFound } from "next/navigation";

import { BoardHeader } from "@/components/custom/BoardHeader";
import { getBoard } from "@/lib/getBoard";

export default async function BoardLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  const board = await getBoard(projectId);

  if (!board) {
    notFound();
  }

  return (
    <div className="flex h-svh flex-col">
      <BoardHeader board={{ name: board.name, projectId: board.projectId }} />
      <main className="min-h-0 flex-1">{children}</main>
    </div>
  );
}
