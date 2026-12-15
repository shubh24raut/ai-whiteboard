import { NextResponse } from "next/server";

import { syncLocalUser } from "@/lib/getLocalUser";

/**
 * Sync the signed-in Clerk user into the local `users` table.
 * Called from the client Provider on every load; safe to call repeatedly.
 */
export async function POST() {
  const user = await syncLocalUser();
  if (!user) {
    return NextResponse.json({ message: "Not authenticated" }, { status: 401 });
  }
  return NextResponse.json({
    id: user.id,
    name: user.name,
    email: user.email,
  });
}
