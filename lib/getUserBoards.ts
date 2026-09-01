import "server-only";
import { cache } from "react";
import { currentUser } from "@clerk/nextjs/server";
import { desc, eq } from "drizzle-orm";

import { boards, db, users, type Board } from "@/db";

/**
 * Boards owned by the signed-in user, newest first.
 * `cache()` dedupes the query across a single request (layout + page).
 */
export const getUserBoards = cache(async (): Promise<Board[]> => {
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
    .select()
    .from(boards)
    .where(eq(boards.userId, localUser.id))
    .orderBy(desc(boards.createdAt));
});
