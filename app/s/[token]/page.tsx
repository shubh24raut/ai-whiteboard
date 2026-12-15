import { notFound } from "next/navigation";

import { BoardViewer } from "@/components/custom/BoardViewer";
import { getPublicBoard } from "@/lib/getBoardAccess";

export default async function PublicBoardPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ view?: string }>;
}) {
  const [{ token }, { view }] = await Promise.all([params, searchParams]);
  const board = await getPublicBoard(token);
  if (!board) notFound();

  return (
    <BoardViewer projectId={board.projectId} view={view} withDrafts={false} />
  );
}
