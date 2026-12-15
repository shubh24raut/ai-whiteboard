import { ReadOnlyDoc } from "@/components/custom/ReadOnlyDoc";
import { ReadOnlyWhiteboard } from "@/components/custom/ReadOnlyWhiteboard";
import { getCanvasContent, getDocContent } from "@/lib/getBoardContent";

/**
 * A board nobody can change from here: archived boards, viewers and the public
 * link. Callers must have checked access first.
 */
export async function BoardViewer({
  projectId,
  view,
  withDrafts,
}: {
  projectId: string;
  view: string | undefined;
  withDrafts: boolean;
}) {
  if (view === "doc") {
    return <ReadOnlyDoc {...await getDocContent(projectId, { withDrafts })} />;
  }
  return <ReadOnlyWhiteboard scene={await getCanvasContent(projectId)} />;
}
