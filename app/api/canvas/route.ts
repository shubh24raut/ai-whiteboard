import { canvasData, db } from "@/db";
import { guardBoard } from "@/lib/guardBoard";
import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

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

  const guard = await guardBoard(body.projectId, "edit");
  if (guard.error) return guard.error;
  const { projectId } = guard;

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
    .values({
      projectId,
      elements,
      appState,
      files,
      thumbnail,
      updatedAt: new Date(),
    })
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
  const guard = await guardBoard(
    req.nextUrl.searchParams.get("projectId"),
    "view",
  );
  if (guard.error) return guard.error;
  const { projectId } = guard;

  const [canvas] = await db
    .select()
    .from(canvasData)
    .where(eq(canvasData.projectId, projectId));

  // No scene saved yet → return an empty scene, not a 404.
  return NextResponse.json(
    {
      canvas: canvas ?? { projectId, elements: [], appState: {}, files: {} },
    },
    { status: 200 },
  );
}
