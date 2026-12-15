import { beforeEach, expect, test } from "vitest";
import { eq } from "drizzle-orm";

import { boards, db, users } from "@/db";
import { getLocalUser, syncLocalUser } from "@/lib/getLocalUser";
import { person, session, signIn, signOut } from "./helpers";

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
