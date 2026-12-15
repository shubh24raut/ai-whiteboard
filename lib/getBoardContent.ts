import "server-only";
import type { JSONContent } from "@tiptap/core";
import { eq } from "drizzle-orm";

import { canvasData, db, docData } from "@/db";

/** The drawing, without the saved editor state, which viewers don't need. */
export async function getCanvasContent(projectId: string) {
  const [canvas] = await db
    .select({ elements: canvasData.elements, files: canvasData.files })
    .from(canvasData)
    .where(eq(canvasData.projectId, projectId));
  return { elements: canvas?.elements ?? [], files: canvas?.files ?? {} };
}

/** The doc. AI drafts nobody has kept yet are only for people who can edit. */
export async function getDocContent(
  projectId: string,
  { withDrafts }: { withDrafts: boolean },
) {
  const [doc] = await db
    .select({ title: docData.title, content: docData.content })
    .from(docData)
    .where(eq(docData.projectId, projectId));

  let content = (doc?.content ?? null) as JSONContent | null;
  if (content?.content && !withDrafts) {
    const kept = content.content.filter((node) => node.type !== "aiDraft");
    content = kept.length ? { ...content, content: kept } : null;
  }
  return { title: doc?.title ?? "", content };
}
