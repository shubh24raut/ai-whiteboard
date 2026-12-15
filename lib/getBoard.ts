import "server-only";
import { cache } from "react";
import { and, eq } from "drizzle-orm";

import { boards, db, type Board } from "@/db";
import { getLocalUser } from "@/lib/getLocalUser";

/**
 * A single board owned by the signed-in user, or null.
 * `cache()` dedupes the query across the request (layout + page).
 */
export const getBoard = cache(
  async (projectId: string): Promise<Board | null> => {
    const user = await getLocalUser();
    if (!user) return null;

    const [board] = await db
      .select()
      .from(boards)
      .where(and(eq(boards.projectId, projectId), eq(boards.userId, user.id)));

    return board ?? null;
  },
);
