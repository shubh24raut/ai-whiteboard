import { NextRequest, NextResponse } from "next/server";

import {
  CHECKPOINT_LIMITS,
  createCheckpoint,
  listCheckpoints,
} from "@/lib/checkpoints";
import { guardBoard } from "@/lib/guardBoard";

const MAX_NAME_LENGTH = 80;

/** The board's checkpoints, for people who can edit it. */
export async function GET(req: NextRequest) {
  const guard = await guardBoard(
    req.nextUrl.searchParams.get("projectId"),
    "edit",
  );
  if (guard.error) return guard.error;

  const checkpoints = await listCheckpoints(guard.projectId, {
    userId: guard.user.id,
    isOwner: guard.role === "owner",
  });
  return NextResponse.json({ checkpoints });
}

/** Saves the stored drawing and doc as a checkpoint. */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const guard = await guardBoard(body?.projectId, "edit");
  if (guard.error) return guard.error;

  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (name.length > MAX_NAME_LENGTH) {
    return NextResponse.json(
      { message: `Use at most ${MAX_NAME_LENGTH} characters.` },
      { status: 400 },
    );
  }

  const result = await createCheckpoint(
    guard.projectId,
    guard.user.id,
    name || null,
  );
  if (result === "saved") return NextResponse.json({}, { status: 201 });
  return NextResponse.json(
    {
      message:
        result === "full"
          ? `A board can keep ${CHECKPOINT_LIMITS.manual} saved checkpoints. Delete one first.`
          : "This board is still empty.",
    },
    { status: 409 },
  );
}
