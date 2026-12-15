import "server-only";
import { cache } from "react";
import { and, eq, isNull } from "drizzle-orm";

import { boardMembers, boards, db, type Board } from "@/db";
import { getLocalUser } from "@/lib/getLocalUser";

export type BoardRole = "owner" | "editor" | "viewer";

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

    const [found] = await db
      .select({ board: boards, memberRole: boardMembers.role })
      .from(boards)
      .leftJoin(
        boardMembers,
        and(
          eq(boardMembers.projectId, boards.projectId),
          eq(boardMembers.email, user.email.toLowerCase()),
        ),
      )
      .where(eq(boards.projectId, projectId));
    if (!found) return null;

    const { board, memberRole } = found;
    if (board.userId === user.id) {
      return { board, role: "owner", canEdit: !board.archivedAt };
    }
    // Archiving pauses sharing.
    if (!memberRole || board.archivedAt) return null;
    return { board, role: memberRole, canEdit: memberRole === "editor" };
  },
);

/** The board behind a public link, if the link is on. Needs no sign-in. */
export const getPublicBoard = cache(async (token: string) => {
  const [board] = await db
    .select({ name: boards.name, projectId: boards.projectId })
    .from(boards)
    .where(and(eq(boards.shareToken, token), isNull(boards.archivedAt)));
  return board ?? null;
});
