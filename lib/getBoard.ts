import "server-only";
import { cache } from "react";
import { currentUser } from "@clerk/nextjs/server";
import { and, eq } from "drizzle-orm";

import { boards, db, users, type Board } from "@/db";

/**
 * A single board owned by the signed-in user, or null.
 * `cache()` dedupes the query across the request (layout + page).
 */
export const getBoard = cache(
  async (projectId: string): Promise<Board | null> => {
    const user = await currentUser();
    if (!user) return null;

    const email =
      user.emailAddresses.find((e) => e.id === user.primaryEmailAddressId)
        ?.emailAddress ?? user.emailAddresses[0]?.emailAddress;

    const [localUser] = await db
      .select()
      .from(users)
      .where(eq(users.email, email ?? ""));

    if (!localUser) return null;

    const [board] = await db
      .select()
      .from(boards)
      .where(and(eq(boards.projectId, projectId), eq(boards.userId, localUser.id)));

    return board ?? null;
  },
);
