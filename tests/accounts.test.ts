import { beforeEach, expect, test, vi } from "vitest";
import { eq } from "drizzle-orm";

import { DELETE as deleteAccount } from "@/app/api/account/route";
import {
  aiRequests,
  aiUsage,
  boardMembers,
  boards,
  canvasData,
  db,
  docData,
  users,
} from "@/db";
import { getAiUsage, takeAiRequest } from "@/lib/aiLimit";
import { getLocalUser, syncLocalUser } from "@/lib/getLocalUser";
import { call, person, session, signIn, signOut } from "./helpers";

beforeEach(async () => {
  await db.delete(users);
  signOut();
});

test("nobody signed in", async () => {
  expect(await getLocalUser()).toBeNull();
});

test("a new person gets one row, even when two tabs sync at once", async () => {
  signIn("ana");
  const [a, b] = await Promise.all([syncLocalUser(), syncLocalUser()]);
  expect(a!.id).toBe(b!.id);
  expect(await db.select().from(users)).toHaveLength(1);
});

test("an account from before clerkId is linked and keeps its boards", async () => {
  const [old] = await db
    .insert(users)
    .values({ email: "Ana@Example.com", name: "Ana" })
    .returning();
  await db
    .insert(boards)
    .values({ name: "B", projectId: "p1", userId: old.id });

  signIn("ana", "ana@example.com");
  const user = await getLocalUser();
  expect(user!.id).toBe(old.id);
  expect(user!.clerkId).toBe("ana");
});

test("changing email keeps the account", async () => {
  signIn("ana");
  const before = await getLocalUser();
  signIn("ana", "new@example.com");
  const after = await syncLocalUser();
  expect(after!.id).toBe(before!.id);
  expect(after!.email).toBe("new@example.com");
});

test("an address someone gave up doesn't come with their boards", async () => {
  signIn("ana", "shared@example.com");
  const ana = await getLocalUser();
  // Ana moves to another address but hasn't been back; Bo now owns the old one.
  signIn("bo", "shared@example.com");
  const bo = await getLocalUser();
  expect(bo!.id).not.toBe(ana!.id);

  signIn("ana", "ana2@example.com");
  const back = await syncLocalUser();
  expect(back!.id).toBe(ana!.id);
  expect(back!.email).toBe("ana2@example.com");
});

test("an unverified address links nothing", async () => {
  await db.insert(users).values({ email: "ana@example.com" });
  session.person = person("thief", "ana@example.com", "unverified");
  expect(await getLocalUser()).toBeNull();
  const [row] = await db
    .select()
    .from(users)
    .where(eq(users.email, "ana@example.com"));
  expect(row.clerkId).toBeNull();
});

/** A person with one board, its content, AI history and one invitation sent. */
async function settle(id: string, invites: string) {
  signIn(id);
  const user = (await getLocalUser())!;
  const projectId = `board-of-${id}`;
  await db.insert(boards).values({ name: "B", projectId, userId: user.id });
  await db.insert(canvasData).values({ projectId });
  await db.insert(docData).values({ projectId });
  await db
    .insert(boardMembers)
    .values({ projectId, email: `${invites}@example.com`, role: "editor" });
  await db
    .insert(aiRequests)
    .values({ userId: user.id, kind: "k", prompt: "" });
  await takeAiRequest(user.id);
  return user;
}

test("deleting an account removes everything of theirs and nothing else", async () => {
  session.deleteUser.mockReset();
  const ana = await settle("ana", "bo");
  const bo = await settle("bo", "ana");

  signOut();
  expect((await call(deleteAccount, "DELETE")).status).toBe(401);
  expect(await db.select().from(users)).toHaveLength(2);

  signIn("ana");
  expect((await call(deleteAccount, "DELETE")).status).toBe(200);
  expect(session.deleteUser).toHaveBeenCalledExactlyOnceWith("ana");

  for (const table of [boards, canvasData, docData]) {
    expect(await db.select().from(table)).toMatchObject([
      { projectId: "board-of-bo" },
    ]);
  }
  expect(await db.select().from(users)).toMatchObject([{ id: bo.id }]);
  expect(await db.select().from(aiRequests)).toMatchObject([{ userId: bo.id }]);
  // Ana's invitation to Bo's board is gone too.
  expect(await db.select().from(boardMembers)).toEqual([]);
  expect(await getAiUsage(ana.id)).toBe(0);
  expect(await getAiUsage(bo.id)).toBe(1);
  await db.delete(aiUsage);
});

test("if the sign-in account can't be deleted, trying again finishes it", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  session.deleteUser.mockReset().mockRejectedValueOnce(new Error("down"));
  await settle("ana", "bo");
  const failed = await call(deleteAccount, "DELETE");
  expect(failed.status).toBe(502);
  expect(failed.body.message).toContain("Try again");
  expect((await call(deleteAccount, "DELETE")).status).toBe(200);
  expect(await db.select().from(users)).toEqual([]);
});
