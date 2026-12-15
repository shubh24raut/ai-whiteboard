import "server-only";
import { currentUser } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

import { getBoard } from "@/lib/getBoard";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Auth + ownership guard for every route that reads or writes a board. */
export async function guardBoard(
  projectId: unknown,
): Promise<{ projectId: string; error?: undefined } | { error: NextResponse }> {
  if (typeof projectId !== "string" || !UUID_RE.test(projectId)) {
    return {
      error: NextResponse.json(
        { message: "A valid projectId is required" },
        { status: 400 },
      ),
    };
  }

  const user = await currentUser();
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

  return { projectId };
}
