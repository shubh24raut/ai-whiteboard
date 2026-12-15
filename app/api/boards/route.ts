import { boards, db } from "@/db";
import { getLocalUser } from "@/lib/getLocalUser";
import { and, desc, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const unauthorized = () =>
  NextResponse.json({ message: "Unauthorized" }, { status: 401 });

export async function POST(req: NextRequest) {
  const user = await getLocalUser();
  if (!user) return unauthorized();

  let body: { name?: unknown; projectId?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { message: "Invalid request body" },
      { status: 400 },
    );
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name) {
    return NextResponse.json({ message: "Name is required" }, { status: 400 });
  }
  if (name.length > 80) {
    return NextResponse.json(
      { message: "Name must be 80 characters or fewer" },
      { status: 400 },
    );
  }

  // The client may generate the id (so it can navigate optimistically);
  // otherwise the server mints one. Either way the format is validated.
  let projectId: string;
  if (body.projectId === undefined) {
    projectId = crypto.randomUUID();
  } else if (
    typeof body.projectId === "string" &&
    UUID_RE.test(body.projectId)
  ) {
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

    // Bust the Data + Router cache for the board list.
    revalidatePath("/dashboard");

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

export async function GET(req: NextRequest) {
  const user = await getLocalUser();
  if (!user) return unauthorized();

  const projectId = req.nextUrl.searchParams.get("projectId");

  // ?projectId=... → single board (scoped to the owner)
  if (projectId) {
    if (!UUID_RE.test(projectId)) {
      return NextResponse.json(
        { message: "projectId must be a valid UUID" },
        { status: 400 },
      );
    }

    const [board] = await db
      .select()
      .from(boards)
      .where(and(eq(boards.projectId, projectId), eq(boards.userId, user.id)));

    if (!board) {
      return NextResponse.json({ message: "Board not found" }, { status: 404 });
    }

    return NextResponse.json({ board }, { status: 200 });
  }

  // no projectId → full list for the user, newest first
  const userBoards = await db
    .select()
    .from(boards)
    .where(eq(boards.userId, user.id))
    .orderBy(desc(boards.createdAt));

  return NextResponse.json({ boards: userBoards }, { status: 200 });
}

export async function DELETE(req: NextRequest) {
  const user = await getLocalUser();
  if (!user) return unauthorized();

  const projectId = req.nextUrl.searchParams.get("projectId");
  if (!projectId || !UUID_RE.test(projectId)) {
    return NextResponse.json(
      { message: "projectId must be a valid UUID" },
      { status: 400 },
    );
  }

  // Scoped to the owner so a user can only delete their own boards.
  const [deleted] = await db
    .delete(boards)
    .where(and(eq(boards.projectId, projectId), eq(boards.userId, user.id)))
    .returning();

  if (!deleted) {
    return NextResponse.json({ message: "Board not found" }, { status: 404 });
  }

  revalidatePath("/dashboard");

  return NextResponse.json(
    { message: "Board deleted", board: deleted },
    { status: 200 },
  );
}
