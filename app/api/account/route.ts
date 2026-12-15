import { auth, clerkClient } from "@clerk/nextjs/server";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";

import { aiUsage, boardMembers, db, users } from "@/db";
import { userUsageKey } from "@/lib/aiLimit";
import { getLocalUser } from "@/lib/getLocalUser";

/**
 * Deletes everything about the signed-in person, then their sign-in account.
 * In that order, so if a step fails they are still signed in and can try again.
 */
export async function DELETE() {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const user = await getLocalUser();
  if (user) {
    // Neither of these is tied to the user's row, so they don't go with it.
    await db
      .delete(boardMembers)
      .where(eq(boardMembers.email, user.email.toLowerCase()));
    await db.delete(aiUsage).where(eq(aiUsage.key, userUsageKey(user.id)));
    // Takes their boards, drawings, docs, invitations and AI history along.
    await db.delete(users).where(eq(users.id, user.id));
  }

  try {
    const clerk = await clerkClient();
    await clerk.users.deleteUser(userId);
  } catch (err) {
    console.error("Deleting the Clerk account failed:", err);
    return NextResponse.json(
      {
        message:
          "Your boards and data are deleted, but your sign-in account isn't yet. Try again.",
      },
      { status: 502 },
    );
  }
  return NextResponse.json({ message: "Account deleted" });
}
