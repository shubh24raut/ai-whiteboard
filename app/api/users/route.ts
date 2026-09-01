import { db, users } from "@/db";
import { currentUser } from "@clerk/nextjs/server";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";

/**
 * Sync the signed-in Clerk user into the local `users` table.
 * Called from the client Provider on every load; safe to call repeatedly.
 */
export async function POST() {
  const user = await currentUser();
  if (!user) {
    return NextResponse.json({ message: "Not authenticated" }, { status: 401 });
  }

  // The backend User object has no `primaryEmailAddress` getter — resolve it
  // from the address list + primaryEmailAddressId.
  const email =
    user.emailAddresses.find((e) => e.id === user.primaryEmailAddressId)
      ?.emailAddress ?? user.emailAddresses[0]?.emailAddress;

  if (!email) {
    return NextResponse.json(
      { message: "No email address on this account" },
      { status: 400 },
    );
  }

  const [existing] = await db
    .select()
    .from(users)
    .where(eq(users.email, email));

  if (existing) {
    return NextResponse.json(existing);
  }

  const [created] = await db
    .insert(users)
    .values({
      name: user.fullName ?? email.split("@")[0],
      email,
    })
    // a concurrent request (StrictMode double-effect, second tab) may have
    // just inserted the same email — don't blow up on the unique constraint.
    .onConflictDoNothing({ target: users.email })
    .returning();

  if (created) {
    return NextResponse.json(created);
  }

  const [row] = await db.select().from(users).where(eq(users.email, email));
  return NextResponse.json(row);
}
