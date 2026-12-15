import { BoardDocument } from "@/components/custom/BoardDocument";
import Whiteboard from "@/components/custom/Whiteboard";

async function BoardPage({
  params,
  searchParams,
}: {
  params: Promise<{ projectId: string }>;
  searchParams: Promise<{ view?: string }>;
}) {
  const [{ projectId }, { view }] = await Promise.all([params, searchParams]);

  return view === "doc" ? (
    <BoardDocument key={projectId} projectId={projectId} />
  ) : (
    <Whiteboard key={projectId} projectId={projectId} />
  );
}

export default BoardPage;
