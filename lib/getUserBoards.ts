import "server-only";
import { cache } from "react";
import { desc, eq, sql } from "drizzle-orm";

import { boardMembers, boards, canvasData, db, docData } from "@/db";
import type { BoardRole } from "@/lib/getBoardAccess";
import { getLocalUser } from "@/lib/getLocalUser";

/** Everything a dashboard card shows. */
export type BoardListItem = {
  projectId: string;
  name: string;
  createdAt: Date;
  archivedAt: Date | null;
  thumbnail: string | null;
  hasDoc: boolean | null;
  role: BoardRole;
  /** Set on boards that belong to someone else. */
  ownerName?: string | null;
};

/**
 * Boards owned by the signed-in user, archived ones included, newest first,
 * with the canvas preview and whether the board's doc has anything in it.
 * `cache()` dedupes the query across a single request (layout + page).
 */
export const getUserBoards = cache(
  async (): Promise<(BoardListItem & { isShared: boolean })[]> => {
    const user = await getLocalUser();
    if (!user) return [];

    const rows = await db
      .select({
        projectId: boards.projectId,
        name: boards.name,
        createdAt: boards.createdAt,
        archivedAt: boards.archivedAt,
        thumbnail: canvasData.thumbnail,
        hasDoc: docData.hasContent,
        isShared: sql<boolean>`(${boards.shareToken} is not null or exists (
          select 1 from ${boardMembers}
          where ${boardMembers.projectId} = ${boards.projectId}
        ))`,
      })
      .from(boards)
      .leftJoin(canvasData, eq(canvasData.projectId, boards.projectId))
      .leftJoin(docData, eq(docData.projectId, boards.projectId))
      .where(eq(boards.userId, user.id))
      .orderBy(desc(boards.createdAt));
    return rows.map((row) => ({ ...row, role: "owner" as const }));
  },
);
