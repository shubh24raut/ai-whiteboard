import { and, eq, sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

import { canvasData, db, docData } from "@/db";
import { dailyCheckpoint } from "@/lib/checkpoints";
import { guardBoard } from "@/lib/guardBoard";

const MAX_TITLE_LENGTH = 300;
const MAX_CONTENT_LENGTH = 2_000_000;

type DocNode = { type?: unknown; text?: unknown; content?: unknown };

function hasText(node: DocNode): boolean {
  if (typeof node?.text === "string" && node.text.trim()) return true;
  return Array.isArray(node?.content) && node.content.some(hasText);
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

  const [[doc], [canvas]] = await Promise.all([
    db.select().from(docData).where(eq(docData.projectId, projectId)),
    db
      .select({
        // AI reads the labels, so a drawing without any is no use to it.
        hasText: sql<boolean>`jsonb_path_exists(${canvasData.elements}, '$[*] ? (@.type == "text" && !(@.isDeleted == true))')`,
      })
      .from(canvasData)
      .where(eq(canvasData.projectId, projectId)),
  ]);

  // Nothing saved yet → an empty doc at version 0, not a 404.
  return NextResponse.json({
    title: doc?.title ?? "",
    content: doc?.content ?? null,
    version: doc?.version ?? 0,
    hasDrawing: canvas?.hasText ?? false,
  });
}

export async function POST(req: NextRequest) {
  let body: {
    projectId?: unknown;
    title?: unknown;
    content?: unknown;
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

  const content = body.content as DocNode | null;
  if (
    typeof body.title !== "string" ||
    !content ||
    content.type !== "doc" ||
    !Number.isInteger(body.version) ||
    typeof body.savedBy !== "string"
  ) {
    return NextResponse.json({ message: "Invalid doc" }, { status: 400 });
  }
  if (
    body.title.length > MAX_TITLE_LENGTH ||
    JSON.stringify(content).length > MAX_CONTENT_LENGTH
  ) {
    return NextResponse.json(
      { message: "This doc is too long to save" },
      { status: 413 },
    );
  }

  const version = body.version as number;
  const values = {
    title: body.title,
    content: content as Record<string, unknown>,
    hasContent: !!body.title.trim() || hasText(content),
    savedBy: body.savedBy,
    updatedAt: new Date(),
  };

  // Write only if the stored version is the one this tab last saw. The day's
  // first change also keeps a checkpoint of what was there before.
  const saved =
    version === 0
      ? await db
          .with(...dailyCheckpoint(projectId))
          .insert(docData)
          .values({ projectId, ...values })
          .onConflictDoNothing({ target: docData.projectId })
          .returning({ version: docData.version })
      : await db
          .with(...dailyCheckpoint(projectId))
          .update(docData)
          .set({ ...values, version: version + 1 })
          .where(
            and(eq(docData.projectId, projectId), eq(docData.version, version)),
          )
          .returning({ version: docData.version });

  if (saved.length === 0) {
    const [current] = await db
      .select({ version: docData.version, savedBy: docData.savedBy })
      .from(docData)
      .where(eq(docData.projectId, projectId));
    return NextResponse.json(
      { message: "This doc was changed somewhere else", current },
      { status: 409 },
    );
  }

  return NextResponse.json({ version: saved[0].version });
}
