import "server-only";
import { NextResponse } from "next/server";

import type { User } from "@/db";
import { getBoardAccess, type BoardAccess } from "@/lib/getBoardAccess";
import { getLocalUser } from "@/lib/getLocalUser";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isBoardId = (value: unknown): value is string =>
  typeof value === "string" && UUID_RE.test(value);

const refuse = (message: string, status: number) => ({
  error: NextResponse.json({ message }, { status }),
});

/**
 * Access guard for every route that touches a board.
 * `need` is what the route is about to do: "view" or "edit" its content, or
 * "own" for renaming, archiving, sharing and deleting.
 */
export async function guardBoard(
  projectId: unknown,
  need: "view" | "edit" | "own",
): Promise<
  | (BoardAccess & { projectId: string; user: User; error?: undefined })
  | { error: NextResponse }
> {
  if (!isBoardId(projectId)) {
    return refuse("A valid projectId is required", 400);
  }

  const user = await getLocalUser();
  if (!user) return refuse("Unauthorized", 401);

  // No access looks the same as no such board, so ids can't be probed.
  const access = await getBoardAccess(projectId);
  if (!access) return refuse("Board not found", 404);

  if (need === "edit" && !access.canEdit) {
    return refuse(
      access.board.archivedAt
        ? "This board is archived. Restore it to make changes."
        : "You can view this board but not change it.",
      403,
    );
  }
  if (need === "own" && access.role !== "owner") {
    return refuse("Only the board's owner can do this.", 403);
  }

  return { ...access, projectId, user };
}
