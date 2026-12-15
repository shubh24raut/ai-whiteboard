import "server-only";
import { cache } from "react";
import { and, desc, eq, isNull } from "drizzle-orm";

import { boardMembers, boards, canvasData, db, docData, users } from "@/db";
import { getLocalUser } from "@/lib/getLocalUser";

/** Boards other people have shared with the signed-in person. */
export const getSharedBoards = cache(async () => {
  const user = await getLocalUser();
  if (!user) return [];

  // Columns are listed one by one so the public link's token stays private.
  return db
    .select({
      projectId: boards.projectId,
      name: boards.name,
      createdAt: boards.createdAt,
      archivedAt: boards.archivedAt,
      thumbnail: canvasData.thumbnail,
      hasDoc: docData.hasContent,
      role: boardMembers.role,
      ownerName: users.name,
    })
    .from(boardMembers)
    .innerJoin(boards, eq(boards.projectId, boardMembers.projectId))
    .innerJoin(users, eq(users.id, boards.userId))
    .leftJoin(canvasData, eq(canvasData.projectId, boards.projectId))
    .leftJoin(docData, eq(docData.projectId, boards.projectId))
    .where(
      and(
        eq(boardMembers.email, user.email.toLowerCase()),
        isNull(boards.archivedAt),
      ),
    )
    .orderBy(desc(boardMembers.createdAt));
});
