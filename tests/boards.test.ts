import { beforeEach, expect, test } from "vitest";
import { eq } from "drizzle-orm";

import { DELETE, PATCH, POST } from "@/app/api/boards/route";
import { GET as readCanvas, POST as saveCanvas } from "@/app/api/canvas/route";
import { GET as readDoc, POST as saveDoc } from "@/app/api/doc/route";
import { boards, db, users } from "@/db";
import { getBoardAccess } from "@/lib/getBoardAccess";
import { getUserBoards } from "@/lib/getUserBoards";
import { call, signIn, signOut } from "./helpers";

const projectId = "11111111-1111-4111-8111-111111111111";
const doc = {
  projectId,
  title: "T",
  content: { type: "doc", content: [{ type: "paragraph" }] },
  version: 0,
  savedBy: "tab",
};
const row = async () =>
  (await db.select().from(boards).where(eq(boards.projectId, projectId)))[0];

beforeEach(async () => {
  await db.delete(users);
  signIn("ana");
  const created = await call(POST, "POST", { name: " Plan ", projectId });
  expect(created.status).toBe(201);
});

test("creating: names are trimmed, ids can't be reused", async () => {
  expect((await row()).name).toBe("Plan");
  const again = await call(POST, "POST", { name: "Other", projectId });
  expect(again.status).toBe(409);
});

test("rename", async () => {
  expect((await call(PATCH, "PATCH", { projectId, name: "New" })).status).toBe(
    200,
  );
  expect((await row()).name).toBe("New");
  for (const name of ["", "   ", "x".repeat(81), 5]) {
    const res = await call(PATCH, "PATCH", { projectId, name });
    expect(res.status).toBe(400);
  }
  expect((await call(PATCH, "PATCH", { projectId })).status).toBe(400);
});

test("an archived board can be read but not changed, until restored", async () => {
  await call(saveDoc, "POST", doc);
  await call(PATCH, "PATCH", { projectId, archived: true });
  expect((await getUserBoards())[0].archivedAt).toBeInstanceOf(Date);

  const canvas = { projectId, elements: [], version: 0, savedBy: "tab" };
  expect(await getBoardAccess(projectId)).toMatchObject({
    role: "owner",
    canEdit: false,
  });
  expect((await call(saveCanvas, "POST", canvas)).status).toBe(403);
  const refused = await call(saveDoc, "POST", { ...doc, version: 1 });
  expect(refused.status).toBe(403);
  expect(refused.body.message).toContain("archived");

  await call(PATCH, "PATCH", { projectId, archived: false });
  expect((await row()).archivedAt).toBeNull();
  expect((await call(saveDoc, "POST", { ...doc, version: 1 })).status).toBe(
    200,
  );
});

test("deleting takes the doc and drawing along", async () => {
  await call(saveDoc, "POST", doc);
  expect((await call(DELETE, "DELETE", { projectId })).status).toBe(200);
  expect((await call(readDoc, "GET", { projectId })).status).toBe(404);
});

test.each([
  ["someone else", () => signIn("bo"), 404],
  ["signed out", signOut, 401],
])("%s can't do anything", async (_who, become, status) => {
  become();
  const results = [
    await call(PATCH, "PATCH", { projectId, name: "Mine" }),
    await call(PATCH, "PATCH", { projectId, archived: true }),
    await call(DELETE, "DELETE", { projectId }),
    await call(readDoc, "GET", { projectId }),
    await call(saveDoc, "POST", doc),
    await call(readCanvas, "GET", { projectId }),
    await call(saveCanvas, "POST", { projectId, elements: [] }),
  ];
  expect(results.map((r) => r.status)).toEqual(Array(7).fill(status));
  expect(await row()).toMatchObject({ name: "Plan", archivedAt: null });
});
