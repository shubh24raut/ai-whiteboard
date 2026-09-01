import { canvasData, db } from "@/db";
import { getBoard } from "@/lib/getBoard";
import { currentUser } from "@clerk/nextjs/server";
import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Auth + ownership guard shared by GET and POST. */
async function guard(projectId: string | null) {
  if (!projectId || !UUID_RE.test(projectId)) {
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

export async function POST(req: NextRequest) {
  let body: {
    projectId?: unknown;
    elements?: unknown;
    appState?: unknown;
    files?: unknown;
    thumbnail?: unknown;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { message: "Invalid request body" },
      { status: 400 },
    );
  }

  const { error, projectId } = await guard(
    typeof body.projectId === "string" ? body.projectId : null,
  );
  if (error) return error;

  const elements = Array.isArray(body.elements) ? body.elements : [];
  const appState =
    body.appState && typeof body.appState === "object"
      ? (body.appState as Record<string, unknown>)
      : {};
  const files =
    body.files && typeof body.files === "object"
      ? (body.files as Record<string, unknown>)
      : {};

  // base64 preview: keep it only if it's a small image data-URI, else null
  // (an empty board sends null so the listing falls back to the placeholder)
  const thumbnail =
    typeof body.thumbnail === "string" &&
    body.thumbnail.startsWith("data:image/") &&
    body.thumbnail.length <= 700_000
      ? body.thumbnail
      : null;

  // One row per board: insert, or update the existing scene.
  const [canvas] = await db
    .insert(canvasData)
    .values({ projectId, elements, appState, files, thumbnail, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: canvasData.projectId,
      set: { elements, appState, files, thumbnail, updatedAt: new Date() },
    })
    .returning();

  return NextResponse.json(
    { message: "Canvas saved", canvas },
    { status: 200 },
  );
}

export async function GET(req: NextRequest) {
  const { error, projectId } = await guard(
    req.nextUrl.searchParams.get("projectId"),
  );
  if (error) return error;

  const [canvas] = await db
    .select()
    .from(canvasData)
    .where(eq(canvasData.projectId, projectId));

  // No scene saved yet → return an empty scene, not a 404.
  return NextResponse.json(
    {
      canvas:
        canvas ?? { projectId, elements: [], appState: {}, files: {} },
    },
    { status: 200 },
  );
}
