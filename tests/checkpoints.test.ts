import { beforeEach, expect, test } from "vitest";
import { eq } from "drizzle-orm";

import * as boardsApi from "@/app/api/boards/route";
import * as canvasApi from "@/app/api/canvas/route";
import * as oneApi from "@/app/api/checkpoints/[id]/route";
import * as listApi from "@/app/api/checkpoints/route";
import * as docApi from "@/app/api/doc/route";
import * as shareApi from "@/app/api/share/route";
import { boardCheckpoints, boards, canvasData, db, docData, users } from "@/db";
import { call, signIn, signOut } from "./helpers";

const projectId = "11111111-1111-4111-8111-111111111111";
const otherBoard = "22222222-2222-4222-8222-222222222222";

const saveDrawing = (shape: string, version: number, board = projectId) =>
  call(canvasApi.POST, "POST", {
    projectId: board,
    elements: shape ? [{ id: shape, type: "image", fileId: shape }] : [],
    files: { [shape]: { data: shape }, unused: {} },
    thumbnail: `data:image/png;${shape}`,
    version,
    savedBy: "tab",
  });
const saveDoc = (title: string, version: number) =>
  call(docApi.POST, "POST", {
    ...{ projectId, title, version, savedBy: "tab" },
    content: { type: "doc", content: [] },
  });

/** Calls a route for one checkpoint. */
const one = (
  method: "GET" | "POST" | "DELETE",
  id: number | string,
  data: Record<string, unknown> = {},
) =>
  call(
    (req) =>
      oneApi[method](req, { params: Promise.resolve({ id: String(id) }) }),
    method,
    { projectId, ...data },
  );
const save = (name?: string) => call(listApi.POST, "POST", { projectId, name });
const list = async () =>
  (await call(listApi.GET, "GET", { projectId })).body.checkpoints;
const board = async () => {
  const drawing = (await call(canvasApi.GET, "GET", { projectId })).body;
  const doc = (await call(docApi.GET, "GET", { projectId })).body;
  return [
    ...[drawing.elements[0]?.id, drawing.version],
    ...[doc.title, doc.version],
  ];
};
const everything = { drawing: true, doc: true };

/** Makes it look as if the board was last changed `days` ago. */
async function age(days: number) {
  const updatedAt = new Date(Date.now() - days * 86_400_000);
  await db.update(canvasData).set({ updatedAt });
  await db.update(docData).set({ updatedAt });
  return updatedAt;
}

beforeEach(async () => {
  await db.delete(users);
  signIn("owner");
  for (const id of [projectId, otherBoard]) {
    await call(boardsApi.POST, "POST", { name: "Plan", projectId: id });
  }
  for (const role of ["editor", "viewer"]) {
    const email = `${role}@example.com`;
    await call(shareApi.POST, "POST", { projectId, email, role });
  }
  await saveDrawing("a", 0);
  await saveDoc("A", 0);
});

test("save, list, preview", async () => {
  expect((await save("  First  ")).status).toBe(201);
  expect((await save()).status).toBe(201);
  const [second, first] = await list();
  expect(second.name).toBeNull();
  expect(first).toMatchObject({
    ...{ kind: "manual", name: "First", author: "owner", canDelete: true },
    thumbnail: "data:image/png;a",
  });
  expect(first.createdAt.slice(0, 10)).toBe(
    new Date().toISOString().slice(0, 10),
  );

  const { body } = await one("GET", first.id);
  expect(body.scene.elements).toMatchObject([{ id: "a" }]);
  expect(body.scene.files).toEqual({ a: { data: "a" } });
  expect(body.doc.title).toBe("A");
  expect((await save("x".repeat(81))).status).toBe(400);
});

test("restoring both, with a copy of what was there", async () => {
  await save();
  await saveDrawing("b", 1);
  await saveDoc("B", 1);
  const [saved] = await list();

  expect((await one("POST", saved.id, everything)).status).toBe(200);
  expect(await board()).toEqual(["a", 3, "A", 3]);

  // The safety copy undoes it.
  const [safety] = await list();
  expect(safety).toMatchObject({ kind: "restore", author: "owner" });
  await one("POST", safety.id, everything);
  expect(await board()).toEqual(["b", 4, "B", 4]);
});

test("restoring only one part", async () => {
  await save();
  await saveDrawing("b", 1);
  await saveDoc("B", 1);
  const [saved] = await list();

  await one("POST", saved.id, { doc: true });
  expect(await board()).toEqual(["b", 2, "A", 3]);
  await one("POST", saved.id, { drawing: true });
  expect(await board()).toEqual(["a", 3, "A", 3]);
  expect((await one("POST", saved.id)).status).toBe(400);
});

test("a tab that still shows the old board can't save over a restore", async () => {
  await save();
  await saveDrawing("b", 1);
  await one("POST", (await list())[0].id, everything);
  const late = await saveDrawing("c", 2);
  expect(late.status).toBe(409);
  // Not taken for a lost reply to its own save.
  expect(late.body.current).toEqual({ version: 3, savedBy: null });
  expect((await saveDoc("C", 1)).status).toBe(409);
});

test("going back to before there was a doc", async () => {
  await db.delete(docData);
  await save();
  await saveDoc("Later", 0);
  await one("POST", (await list())[0].id, everything);
  expect(await board()).toEqual(["a", 2, "", 2]);
});

test("once a day, the board as it was before the first change", async () => {
  expect(await list()).toEqual([]); // the board is from today

  const lastChange = await age(2);
  await saveDrawing("b", 1);
  await saveDrawing("c", 2);
  await saveDoc("B", 1);
  const copies = await list();
  expect(copies).toHaveLength(1);
  expect(copies[0]).toMatchObject({
    ...{ kind: "auto", author: null },
    createdAt: lastChange.toISOString(),
  });
  const { body } = await one("GET", copies[0].id);
  expect([body.scene.elements[0].id, body.doc.title]).toEqual(["a", "A"]);
});

test("the first drawing on an older doc also keeps the day's copy", async () => {
  await db.delete(canvasData);
  await age(1);
  await saveDrawing("new", 0);
  await saveDoc("B", 1);
  const copies = await list();
  expect(copies).toHaveLength(1);
  expect((await one("GET", copies[0].id)).body.doc.title).toBe("A");
});

test("saves at the same moment keep one copy", async () => {
  await age(1);
  await Promise.all([saveDrawing("b", 1), saveDoc("B", 1)]);
  expect(await list()).toHaveLength(1);
});

test("empty boards aren't copied", async () => {
  await db.delete(docData);
  await saveDrawing("", 1);
  const refused = await save();
  expect(refused.status).toBe(409);
  expect(refused.body.message).toContain("empty");
  await age(1);
  expect((await saveDrawing("b", 2)).status).toBe(200);
  expect(await list()).toEqual([]);
});

test("limits: manual ones are refused, others replace the oldest", async () => {
  for (let i = 0; i < 10; i++) {
    expect((await save(`${i}`)).status).toBe(201);
  }
  const refused = await save("too many");
  expect(refused.status).toBe(409);
  expect(refused.body.message).toContain("10");

  const { id } = (await list())[0];
  for (let i = 0; i < 4; i++) await one("POST", id, everything);

  for (let days = 20; days > 10; days--) {
    const day = new Date(Date.now() - days * 86_400_000);
    await db.insert(boardCheckpoints).values({
      ...{ projectId, kind: "auto", name: `${days}`, createdAt: day },
      day: day.toISOString().slice(0, 10),
    });
  }
  await age(1);
  const { version } = (await call(canvasApi.GET, "GET", { projectId })).body;
  await saveDrawing("z", version);

  const kinds = (await list()).map((c: { kind: string }) => c.kind);
  const count = (kind: string) => kinds.filter((k: string) => k === kind);
  expect(count("manual")).toHaveLength(10);
  expect(count("restore")).toHaveLength(3);
  // Ten were there (more than allowed): the newest six and today's are left.
  expect(count("auto")).toHaveLength(7);
  const names = (await list()).map((c: { name: string }) => c.name);
  expect(names).toContain("16");
  expect(names).not.toContain("17");
});

/** Every checkpoint route, and the status it answers with. */
async function tryEverything(id: number) {
  return [
    (await call(listApi.GET, "GET", { projectId })).status,
    (await save()).status,
    (await one("GET", id)).status,
    (await one("POST", id, everything)).status,
    (await one("DELETE", id)).status,
  ];
}

test.each([
  ["owner", () => signIn("owner"), [200, 201, 200, 200, 200]],
  // Someone else's checkpoint: use it, but don't delete it.
  ["editor", () => signIn("editor"), [200, 201, 200, 200, 403]],
  ["viewer", () => signIn("viewer"), [403, 403, 403, 403, 403]],
  ["a stranger", () => signIn("stranger"), [404, 404, 404, 404, 404]],
  ["signed out", signOut, [401, 401, 401, 401, 401]],
])("access: %s", async (_who, become, statuses) => {
  await save();
  const [{ id }] = await list();
  become();
  expect(await tryEverything(id)).toEqual(statuses);
});

test("editors delete their own", async () => {
  signIn("editor");
  await save();
  const [mine] = await list();
  expect(mine.canDelete).toBe(true);
  expect((await one("DELETE", mine.id)).status).toBe(200);
  expect(await list()).toEqual([]);
});

test("an id from another board opens nothing", async () => {
  await saveDrawing("secret", 0, otherBoard);
  await call(listApi.POST, "POST", { projectId: otherBoard });
  const [theirs] = await db
    .select({ id: boardCheckpoints.id })
    .from(boardCheckpoints)
    .where(eq(boardCheckpoints.projectId, otherBoard));

  for (const id of [theirs.id, 999_999, "x", "1e3"]) {
    expect((await one("GET", id)).status).toBe(404);
    expect((await one("POST", id, everything)).status).toBe(404);
    expect((await one("DELETE", id)).status).toBe(404);
  }
  expect(await board()).toEqual(["a", 1, "A", 1]);
  expect(await list()).toEqual([]); // not even a safety copy
});

test("archived boards can't be restored, deleted ones leave nothing", async () => {
  await save();
  const [{ id }] = await list();
  await call(boardsApi.PATCH, "PATCH", { projectId, archived: true });
  expect((await one("POST", id, everything)).status).toBe(403);
  await call(boardsApi.DELETE, "DELETE", { projectId });
  expect(await db.select().from(boards)).toHaveLength(1);
  expect(await db.select().from(boardCheckpoints)).toHaveLength(0);
});
