import { aiRequests, boards, db } from "@/db";
import { getLocalUser } from "@/lib/getLocalUser";
import { guardBoard, isBoardId } from "@/lib/guardBoard";
import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";

const MAX_NAME_LENGTH = 80;

function readName(value: unknown) {
  const name = typeof value === "string" ? value.trim() : "";
  const message = !name
    ? "Name is required"
    : name.length > MAX_NAME_LENGTH
      ? `Name must be ${MAX_NAME_LENGTH} characters or fewer`
      : null;
  return message
    ? { error: NextResponse.json({ message }, { status: 400 }) }
    : { name };
}

export async function POST(req: NextRequest) {
  const user = await getLocalUser();
  if (!user) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  let body: { name?: unknown; projectId?: unknown; aiRequestId?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { message: "Invalid request body" },
      { status: 400 },
    );
  }

  const { name, error } = readName(body.name);
  if (error) return error;

  // The client may generate the id (so it can navigate optimistically);
  // otherwise the server mints one. Either way the format is validated.
  let projectId: string;
  if (body.projectId === undefined) {
    projectId = crypto.randomUUID();
  } else if (isBoardId(body.projectId)) {
    projectId = body.projectId;
  } else {
    return NextResponse.json(
      { message: "projectId must be a valid UUID" },
      { status: 400 },
    );
  }

  try {
    const [board] = await db
      .insert(boards)
      .values({ name, projectId, userId: user.id })
      .returning();

    // AI Helper makes the diagram first: link its request to the new board.
    if (Number.isSafeInteger(body.aiRequestId)) {
      await db
        .update(aiRequests)
        .set({ projectId })
        .where(
          and(
            eq(aiRequests.id, body.aiRequestId as number),
            eq(aiRequests.userId, user.id),
            isNull(aiRequests.projectId),
          ),
        );
    }

    // Bust the Data + Router cache for the board list.
    revalidatePath("/dashboard", "layout");

    return NextResponse.json(
      { message: "Board created successfully", board },
      { status: 201 },
    );
  } catch (err) {
    // Unique violation on project_id (client sent a colliding id).
    const { cause } = err as { cause?: { code?: string } };
    if (cause?.code === "23505") {
      return NextResponse.json(
        { message: "A board with that id already exists" },
        { status: 409 },
      );
    }
    console.error("POST /api/boards failed:", err);
    return NextResponse.json(
      { message: "Could not create board" },
      { status: 500 },
    );
  }
}

/** Rename, archive or restore a board. */
export async function PATCH(req: NextRequest) {
  let body: { projectId?: unknown; name?: unknown; archived?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { message: "Invalid request body" },
      { status: 400 },
    );
  }

  const guard = await guardBoard(body.projectId, "own");
  if (guard.error) return guard.error;

  const changes: { name?: string; archivedAt?: Date | null } = {};
  if (body.name !== undefined) {
    const { name, error } = readName(body.name);
    if (error) return error;
    changes.name = name;
  }
  if (typeof body.archived === "boolean") {
    changes.archivedAt = body.archived ? new Date() : null;
  }
  if (Object.keys(changes).length === 0) {
    return NextResponse.json({ message: "Nothing to change" }, { status: 400 });
  }

  const [board] = await db
    .update(boards)
    .set(changes)
    .where(eq(boards.projectId, guard.projectId))
    .returning();
  revalidatePath("/dashboard", "layout");

  return NextResponse.json({ board });
}

export async function DELETE(req: NextRequest) {
  const guard = await guardBoard(
    req.nextUrl.searchParams.get("projectId"),
    "own",
  );
  if (guard.error) return guard.error;

  await db.delete(boards).where(eq(boards.projectId, guard.projectId));
  revalidatePath("/dashboard", "layout");

  return NextResponse.json({ message: "Board deleted" });
}
