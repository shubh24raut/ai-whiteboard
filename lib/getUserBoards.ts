import "server-only";
import { cache } from "react";
import { currentUser } from "@clerk/nextjs/server";
import { desc, eq } from "drizzle-orm";

import { boards, canvasData, db, docData, users, type Board } from "@/db";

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
  const user = await currentUser();
  if (!user) return [];

  const email =
    user.emailAddresses.find((e) => e.id === user.primaryEmailAddressId)
      ?.emailAddress ?? user.emailAddresses[0]?.emailAddress;

  const [localUser] = await db
    .select()
    .from(users)
    .where(eq(users.email, email ?? ""));

  if (!localUser) return [];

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
    .where(eq(boards.userId, localUser.id))
    .orderBy(desc(boards.createdAt));
});
