import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";

import {
  deleteCheckpoint,
  readCheckpoint,
  restoreCheckpoint,
} from "@/lib/checkpoints";
import { guardBoard } from "@/lib/guardBoard";

type Context = { params: Promise<{ id: string }> };

const refuse = (message: string, status: number) =>
  NextResponse.json({ message }, { status });
const notFound = () => refuse("This checkpoint no longer exists.", 404);

/** 0 for anything that can't be an id; no checkpoint has that one. */
async function idFrom({ params }: Context) {
  const { id } = await params;
  return /^\d{1,9}$/.test(id) ? Number(id) : 0;
}

/** The content, for the preview. */
export async function GET(req: NextRequest, context: Context) {
  const guard = await guardBoard(
    req.nextUrl.searchParams.get("projectId"),
    "edit",
  );
  if (guard.error) return guard.error;

  const found = await readCheckpoint(guard.projectId, await idFrom(context));
  return found ? NextResponse.json(found) : notFound();
}

/** Restores the drawing, the doc or both. */
export async function POST(req: NextRequest, context: Context) {
  const body = await req.json().catch(() => null);
  const guard = await guardBoard(body?.projectId, "edit");
  if (guard.error) return guard.error;

  const parts = { drawing: body.drawing === true, doc: body.doc === true };
  if (!parts.drawing && !parts.doc) {
    return refuse("Choose the drawing, the doc or both.", 400);
  }

  const restored = await restoreCheckpoint(
    guard.projectId,
    await idFrom(context),
    guard.user.id,
    parts,
  );
  if (!restored) return notFound();
  revalidatePath("/dashboard", "layout"); // shows the board's picture
  return NextResponse.json({});
}

export async function DELETE(req: NextRequest, context: Context) {
  const guard = await guardBoard(
    req.nextUrl.searchParams.get("projectId"),
    "edit",
  );
  if (guard.error) return guard.error;

  const result = await deleteCheckpoint(
    guard.projectId,
    await idFrom(context),
    { userId: guard.user.id, isOwner: guard.role === "owner" },
  );
  if (result === "not-found") return notFound();
  if (result === "not-yours") {
    return refuse(
      "Only the board's owner, or whoever saved it, can delete this.",
      403,
    );
  }
  return NextResponse.json({});
}
