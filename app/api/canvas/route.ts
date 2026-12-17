import { canvasData, db, docData } from "@/db";
import { dailyCheckpoint } from "@/lib/checkpoints";
import { guardBoard } from "@/lib/guardBoard";
import { and, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  let body: {
    projectId?: unknown;
    elements?: unknown;
    appState?: unknown;
    files?: unknown;
    thumbnail?: unknown;
    version?: unknown;
    savedBy?: unknown;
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

  if (!Number.isInteger(body.version) || typeof body.savedBy !== "string") {
    return NextResponse.json(
      { message: "Reload the page to keep saving" },
      { status: 400 },
    );
  }
  const version = body.version as number;
  const values = {
    elements,
    appState,
    files,
    thumbnail,
    savedBy: body.savedBy,
    updatedAt: new Date(),
  };

  // Write only if the stored version is the one this tab last saw. The day's
  // first change also keeps a checkpoint of what was there before.
  const saved =
    version === 0
      ? await db
          .with(...dailyCheckpoint(projectId))
          .insert(canvasData)
          .values({ projectId, ...values })
          .onConflictDoNothing({ target: canvasData.projectId })
          .returning({ version: canvasData.version })
      : await db
          .with(...dailyCheckpoint(projectId))
          .update(canvasData)
          .set({ ...values, version: version + 1 })
          .where(
            and(
              eq(canvasData.projectId, projectId),
              eq(canvasData.version, version),
            ),
          )
          .returning({ version: canvasData.version });

  if (saved.length === 0) {
    const [current] = await db
      .select({ version: canvasData.version, savedBy: canvasData.savedBy })
      .from(canvasData)
      .where(eq(canvasData.projectId, projectId));
    return NextResponse.json(
      { message: "This whiteboard was changed somewhere else", current },
      { status: 409 },
    );
  }

  return NextResponse.json({ version: saved[0].version });
}

/**
 * What the editor opens. View-only pages read through lib/getBoardContent.ts,
 * which leaves out unreviewed AI text and deleted shapes.
 */
export async function GET(req: NextRequest) {
  const guard = await guardBoard(
    req.nextUrl.searchParams.get("projectId"),
    "edit",
  );
  if (guard.error) return guard.error;
  const { projectId } = guard;

  const [[canvas], [doc]] = await Promise.all([
    db.select().from(canvasData).where(eq(canvasData.projectId, projectId)),
    db
      .select({ hasContent: docData.hasContent })
      .from(docData)
      .where(eq(docData.projectId, projectId)),
  ]);

  // Nothing saved yet → an empty scene at version 0, not a 404.
  return NextResponse.json({
    elements: canvas?.elements ?? [],
    files: canvas?.files ?? {},
    version: canvas?.version ?? 0,
    hasDoc: doc?.hasContent ?? false,
  });
}
