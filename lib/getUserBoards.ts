import "server-only";
import { cache } from "react";
import { desc, eq } from "drizzle-orm";

import { boards, canvasData, db, docData, type Board } from "@/db";
import { getLocalUser } from "@/lib/getLocalUser";

export type BoardListItem = Board & {
  thumbnail: string | null;
  hasDoc: boolean | null;
};

/**
 * Boards owned by the signed-in user, newest first, with the canvas preview
 * and whether the board's doc has anything in it.
 * `cache()` dedupes the query across a single request (layout + page).
 */
export const getUserBoards = cache(async (): Promise<BoardListItem[]> => {
  const user = await getLocalUser();
  if (!user) return [];

  return db
    .select({
      id: boards.id,
      projectId: boards.projectId,
      userId: boards.userId,
      name: boards.name,
      createdAt: boards.createdAt,
      thumbnail: canvasData.thumbnail,
      hasDoc: docData.hasContent,
    })
    .from(boards)
    .leftJoin(canvasData, eq(canvasData.projectId, boards.projectId))
    .leftJoin(docData, eq(docData.projectId, boards.projectId))
    .where(eq(boards.userId, user.id))
    .orderBy(desc(boards.createdAt));
});
