import "server-only";
import { cache } from "react";
import { auth, currentUser } from "@clerk/nextjs/server";
import { and, eq, isNull, ne, or, sql } from "drizzle-orm";

import { db, users, type User } from "@/db";

/**
 * The signed-in person's row in `users`, or null when signed out.
 * The usual case is one query and no call to Clerk; only someone new goes
 * through `syncLocalUser()`. `cache()` dedupes it across a page render.
 */
export const getLocalUser = cache(async (): Promise<User | null> => {
  const { userId } = await auth();
  if (!userId) return null;

  const [known] = await db
    .select()
    .from(users)
    .where(eq(users.clerkId, userId));
  return known ?? syncLocalUser();
});

/**
 * Creates or refreshes the signed-in person's row from Clerk.
 *
 * People are recognised by Clerk id, so changing an email keeps their boards.
 * The email is only trusted when Clerk has verified it: it is what links
 * accounts from before `clerkId` existed, and what invites are matched on.
 */
export async function syncLocalUser(): Promise<User | null> {
  const person = await currentUser();
  if (!person) return null;

  const primary = person.emailAddresses.find(
    (e) => e.id === person.primaryEmailAddressId,
  );
  if (primary?.verification?.status !== "verified") return null;
  const email = primary.emailAddress.toLowerCase();
  const name = person.fullName ?? email.split("@")[0];
  const hasThisEmail = eq(sql`lower(${users.email})`, email);

  // Someone else's row may still hold this address if they moved to another
  // one. Free it rather than handing over their boards.
  const [holder] = await db
    .select({ id: users.id, clerkId: users.clerkId })
    .from(users)
    .where(and(hasThisEmail, ne(users.clerkId, person.id)));
  if (holder) {
    await db
      .update(users)
      .set({ email: `moved:${holder.clerkId}` })
      .where(and(eq(users.id, holder.id), hasThisEmail));
  }

  const [updated] = await db
    .update(users)
    .set({ clerkId: person.id, email, name })
    .where(
      or(
        eq(users.clerkId, person.id),
        and(hasThisEmail, isNull(users.clerkId)),
      ),
    )
    .returning();
  if (updated) return updated;

  const [created] = await db
    .insert(users)
    .values({ clerkId: person.id, email, name })
    // A second tab may have just created the same person.
    .onConflictDoNothing()
    .returning();
  if (created) return created;

  const [row] = await db
    .select()
    .from(users)
    .where(eq(users.clerkId, person.id));
  return row ?? null;
}
