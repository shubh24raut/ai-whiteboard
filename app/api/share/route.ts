import { randomBytes } from "node:crypto";
import { and, asc, count, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";

import { boardMembers, boards, db } from "@/db";
import { guardBoard } from "@/lib/guardBoard";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_MEMBERS = 50;

const refuse = (message: string, status = 400) =>
  NextResponse.json({ message }, { status });

const cleanEmail = (value: unknown) =>
  typeof value === "string" ? value.trim().toLowerCase() : "";

/** Who and what a board is shared with. Owner only: it holds emails. */
export async function GET(req: NextRequest) {
  const guard = await guardBoard(
    req.nextUrl.searchParams.get("projectId"),
    "own",
  );
  if (guard.error) return guard.error;

  const members = await db
    .select({ email: boardMembers.email, role: boardMembers.role })
    .from(boardMembers)
    .where(eq(boardMembers.projectId, guard.projectId))
    .orderBy(asc(boardMembers.createdAt));
  return NextResponse.json({ token: guard.board.shareToken, members });
}

/** Turns the public link on or off. Off is final: the next link is new. */
export async function PATCH(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const guard = await guardBoard(body?.projectId, "own");
  if (guard.error) return guard.error;
  if (typeof body.link !== "boolean") return refuse("Invalid request body");

  const token = body.link
    ? (guard.board.shareToken ?? randomBytes(18).toString("base64url"))
    : null;
  await db
    .update(boards)
    .set({ shareToken: token })
    .where(eq(boards.projectId, guard.projectId));
  revalidatePath("/dashboard", "layout");
  return NextResponse.json({ token });
}

/** Invites someone, or changes what they can do. */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const guard = await guardBoard(body?.projectId, "own");
  if (guard.error) return guard.error;
  const { projectId, user } = guard;

  const email = cleanEmail(body.email);
  if (!EMAIL_RE.test(email) || email.length > 254) {
    return refuse("Enter a full email address, such as name@example.com.");
  }
  if (email === user.email.toLowerCase()) {
    return refuse("You already own this board.");
  }
  if (body.role !== "viewer" && body.role !== "editor") {
    return refuse("Invalid role");
  }

  const [{ total }] = await db
    .select({ total: count() })
    .from(boardMembers)
    .where(eq(boardMembers.projectId, projectId));
  if (total >= MAX_MEMBERS) {
    return refuse(`A board can be shared with up to ${MAX_MEMBERS} people.`);
  }

  await db
    .insert(boardMembers)
    .values({ projectId, email, role: body.role })
    .onConflictDoUpdate({
      target: [boardMembers.projectId, boardMembers.email],
      set: { role: body.role },
    });
  revalidatePath("/dashboard", "layout");
  return NextResponse.json({ member: { email, role: body.role } });
}

/** The owner removes someone, or (without an email) someone leaves. */
export async function DELETE(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const leaving = !params.has("email");
  const guard = await guardBoard(
    params.get("projectId"),
    leaving ? "view" : "own",
  );
  if (guard.error) return guard.error;

  const email = cleanEmail(leaving ? guard.user.email : params.get("email"));
  await db
    .delete(boardMembers)
    .where(
      and(
        eq(boardMembers.projectId, guard.projectId),
        eq(boardMembers.email, email),
      ),
    );
  revalidatePath("/dashboard", "layout");
  return NextResponse.json({ message: "Removed" });
}
