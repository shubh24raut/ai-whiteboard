import "server-only";
import { NextResponse } from "next/server";

import type { User } from "@/db";
import { getBoard } from "@/lib/getBoard";
import { getLocalUser } from "@/lib/getLocalUser";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Auth + ownership guard for every route that reads or writes a board. */
export async function guardBoard(
  projectId: unknown,
): Promise<
  { projectId: string; user: User; error?: undefined } | { error: NextResponse }
> {
  if (typeof projectId !== "string" || !UUID_RE.test(projectId)) {
    return {
      error: NextResponse.json(
        { message: "A valid projectId is required" },
        { status: 400 },
      ),
    };
  }

  const user = await getLocalUser();
  if (!user) {
    return {
      error: NextResponse.json({ message: "Unauthorized" }, { status: 401 }),
    };
  }

  // getBoard returns the board only if it belongs to the signed-in user.
  const board = await getBoard(projectId);
  if (!board) {
    return {
      error: NextResponse.json({ message: "Board not found" }, { status: 404 }),
    };
  }

  return { projectId, user };
}
