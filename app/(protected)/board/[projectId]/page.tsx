import { notFound } from "next/navigation";

import { BoardDocument } from "@/components/custom/BoardDocument";
import { BoardViewer } from "@/components/custom/BoardViewer";
import Whiteboard from "@/components/custom/Whiteboard";
import { getBoardAccess } from "@/lib/getBoardAccess";

async function BoardPage({
  params,
  searchParams,
}: {
  params: Promise<{ projectId: string }>;
  searchParams: Promise<{ view?: string }>;
}) {
  const [{ projectId }, { view }] = await Promise.all([params, searchParams]);

  // Checked here as well as in the layout: layouts don't re-run on every
  // navigation, so they can't be the only guard.
  const access = await getBoardAccess(projectId);
  if (!access) notFound();

  if (!access.canEdit) {
    return (
      <BoardViewer
        projectId={projectId}
        view={view}
        withDrafts={access.role === "owner"}
      />
    );
  }
  return view === "doc" ? (
    <BoardDocument key={projectId} projectId={projectId} />
  ) : (
    <Whiteboard key={projectId} projectId={projectId} />
  );
}

export default BoardPage;
