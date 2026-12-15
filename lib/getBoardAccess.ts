import "server-only";
import { cache } from "react";
import { and, eq } from "drizzle-orm";

import { boards, db, type Board } from "@/db";
import { getLocalUser } from "@/lib/getLocalUser";

export type BoardRole = "owner";

export type BoardAccess = {
  board: Board;
  role: BoardRole;
  /** False for viewers, and for everyone while the board is archived. */
  canEdit: boolean;
};

/**
 * What the signed-in person may do with a board, or null for no access.
 * Every page and route decides through this, so the rules live in one place.
 */
export const getBoardAccess = cache(
  async (projectId: string): Promise<BoardAccess | null> => {
    const user = await getLocalUser();
    if (!user) return null;

    const [board] = await db
      .select()
      .from(boards)
      .where(and(eq(boards.projectId, projectId), eq(boards.userId, user.id)));
    if (!board) return null;

    return { board, role: "owner", canEdit: !board.archivedAt };
  },
);
