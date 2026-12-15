import { beforeEach, expect, test } from "vitest";
import { eq } from "drizzle-orm";

import { POST as aiDoc } from "@/app/api/ai/doc/route";
import * as boardsApi from "@/app/api/boards/route";
import * as canvasApi from "@/app/api/canvas/route";
import * as docApi from "@/app/api/doc/route";
import * as shareApi from "@/app/api/share/route";
import { boards, db, users } from "@/db";
import { getBoardAccess, getPublicBoard } from "@/lib/getBoardAccess";
import { getCanvasContent, getDocContent } from "@/lib/getBoardContent";
import { getSharedBoards } from "@/lib/getSharedBoards";
import { getUserBoards } from "@/lib/getUserBoards";
import { call, person, session, signIn, signOut } from "./helpers";

const projectId = "11111111-1111-4111-8111-111111111111";
const paragraph = (text: string) => ({
  type: "paragraph",
  content: [{ type: "text", text }],
});
const doc = (version: number) => ({
  projectId,
  title: "T",
  content: {
    type: "doc",
    content: [
      paragraph("kept"),
      {
        type: "aiDraft",
        attrs: { id: "d" },
        content: [paragraph("unreviewed")],
      },
    ],
  },
  version,
  savedBy: "tab",
});
const canvas = (version: number, savedBy = "tab") => ({
  projectId,
  elements: [
    { id: "a", type: "rectangle" },
    { id: "b", type: "image", fileId: "gone", isDeleted: true },
    { id: "c", type: "image", fileId: "shown" },
  ],
  files: { gone: { secret: 1 }, shown: { ok: 1 } },
  version,
  savedBy,
});
const invite = (email: string, role: string) =>
  call(shareApi.POST, "POST", { projectId, email, role });
const setLink = (link: boolean) =>
  call(shareApi.PATCH, "PATCH", { projectId, link });
const archive = (archived: boolean) =>
  call(boardsApi.PATCH, "PATCH", { projectId, archived });

beforeEach(async () => {
  await db.delete(users);
  signIn("owner");
  await call(boardsApi.POST, "POST", { name: "Plan", projectId });
  await call(docApi.POST, "POST", doc(0));
  await call(canvasApi.POST, "POST", canvas(0));
  await invite("Editor@Example.com ", "editor");
  await invite("viewer@example.com", "viewer");
});

/** Every route that touches a board, and the status it answers with. */
async function tryEverything() {
  const status = async (result: ReturnType<typeof call>) =>
    (await result).status;
  return {
    readDoc: await status(call(docApi.GET, "GET", { projectId })),
    readCanvas: await status(call(canvasApi.GET, "GET", { projectId })),
    saveDoc: await status(call(docApi.POST, "POST", doc(1))),
    saveCanvas: await status(call(canvasApi.POST, "POST", canvas(1))),
    // 400 = let through to the next check, which has no valid request
    aiDoc: await status(call(aiDoc, "POST", { projectId })),
    readSharing: await status(call(shareApi.GET, "GET", { projectId })),
    setLink: await status(setLink(true)),
    invite: await status(invite("x@example.com", "editor")),
    removeOther: await status(
      call(shareApi.DELETE, "DELETE", {
        projectId,
        email: "nobody@example.com",
      }),
    ),
    rename: await status(
      call(boardsApi.PATCH, "PATCH", { projectId, name: "N" }),
    ),
    archive: await status(archive(false)),
  };
}

const owning = [
  "readSharing",
  "setLink",
  "invite",
  "removeOther",
  "rename",
  "archive",
];
const all = (status: number, keys: string[]) =>
  Object.fromEntries(keys.map((k) => [k, status]));

test("owner: everything", async () => {
  expect(await tryEverything()).toEqual({
    ...all(200, ["readDoc", "readCanvas", "saveDoc", "saveCanvas", ...owning]),
    aiDoc: 400,
  });
});

test("editor: content only", async () => {
  signIn("editor");
  expect(await tryEverything()).toEqual({
    ...all(200, ["readDoc", "readCanvas", "saveDoc", "saveCanvas"]),
    aiDoc: 400,
    ...all(403, owning),
  });
  const del = await call(boardsApi.DELETE, "DELETE", { projectId });
  expect(del.status).toBe(403);
});

test("viewer: no route to the raw content, and no changes", async () => {
  signIn("viewer");
  expect(await tryEverything()).toEqual({
    // The page reads for them; see the tests on what viewers get.
    ...all(403, ["readDoc", "readCanvas", "saveDoc", "saveCanvas", "aiDoc"]),
    ...all(403, owning),
  });
  expect((await getBoardAccess(projectId))?.role).toBe("viewer");
});

test.each([
  ["a stranger", () => signIn("stranger"), 404],
  ["signed out", signOut, 401],
  [
    "an invited address that isn't verified",
    () => {
      session.person = person("x", "editor@example.com", "unverified");
    },
    401,
  ],
])("%s: nothing", async (_who, become, status) => {
  become();
  const results = await tryEverything();
  expect(results).toEqual(all(status, Object.keys(results)));
});

test("a removed person loses access; so does one who leaves", async () => {
  await call(shareApi.DELETE, "DELETE", {
    projectId,
    email: "editor@example.com",
  });
  signIn("editor");
  expect((await call(docApi.GET, "GET", { projectId })).status).toBe(404);

  signIn("viewer");
  expect(await getSharedBoards()).toHaveLength(1);
  const left = await call(shareApi.DELETE, "DELETE", { projectId });
  expect(left.status).toBe(200);
  expect(await getSharedBoards()).toHaveLength(0);
  expect((await call(docApi.GET, "GET", { projectId })).status).toBe(404);
});

test("changing a role takes effect", async () => {
  await invite("editor@example.com", "viewer");
  signIn("editor");
  expect((await call(docApi.POST, "POST", doc(1))).status).toBe(403);
});

test("invites are checked", async () => {
  expect((await invite("nope", "viewer")).status).toBe(400);
  expect((await invite("owner@example.com", "viewer")).status).toBe(400);
  expect((await invite("a@example.com", "owner")).status).toBe(400);
});

test("the public link: on, same, off for good, new", async () => {
  const { token } = (await setLink(true)).body;
  expect(token.length).toBeGreaterThanOrEqual(24);
  expect((await setLink(true)).body.token).toBe(token);

  signOut();
  expect(await getPublicBoard(token)).toEqual({ name: "Plan", projectId });

  signIn("owner");
  await setLink(false);
  expect(await getPublicBoard(token)).toBeNull();
  expect((await setLink(true)).body.token).not.toBe(token);
  expect(await getPublicBoard(token)).toBeNull();
});

test("archiving pauses the link and invites, restoring resumes them", async () => {
  const { token } = (await setLink(true)).body;
  await archive(true);
  expect(await getPublicBoard(token)).toBeNull();
  signIn("editor");
  expect((await call(docApi.GET, "GET", { projectId })).status).toBe(404);
  expect(await getSharedBoards()).toHaveLength(0);

  signIn("owner");
  await archive(false);
  expect(await getPublicBoard(token)).not.toBeNull();
  signIn("editor");
  expect((await call(docApi.GET, "GET", { projectId })).status).toBe(200);
});

test("viewers don't get unreviewed AI text or deleted shapes", async () => {
  const shown = await getDocContent(projectId, { withDrafts: false });
  expect(JSON.stringify(shown)).toContain("kept");
  expect(JSON.stringify(shown)).not.toContain("unreviewed");

  const scene = await getCanvasContent(projectId);
  expect(scene.elements).toHaveLength(2);
  expect(scene.files).toEqual({ shown: { ok: 1 } });
});

test("the link's secret never reaches other people's dashboards", async () => {
  const { token } = (await setLink(true)).body;
  signIn("viewer");
  const [board] = await getSharedBoards();
  expect(board).toMatchObject({ role: "viewer", ownerName: "owner" });
  expect(JSON.stringify(board)).not.toContain(token);
});

test("the dashboard knows which boards are shared", async () => {
  expect((await getUserBoards())[0].isShared).toBe(true);
  const other = "22222222-2222-4222-8222-222222222222";
  await call(boardsApi.POST, "POST", { name: "Alone", projectId: other });
  const list = await getUserBoards();
  expect(list.map((b) => [b.name, b.isShared])).toEqual([
    ["Alone", false],
    ["Plan", true],
  ]);
  await db
    .update(boards)
    .set({ shareToken: "x" })
    .where(eq(boards.projectId, other));
  expect((await getUserBoards()).every((b) => b.isShared)).toBe(true);
});

test("two editors of a drawing can't overwrite each other", async () => {
  const mine = await call(canvasApi.POST, "POST", canvas(1, "owner-tab"));
  expect(mine).toMatchObject({ status: 200, body: { version: 2 } });
  signIn("editor");
  const stale = await call(canvasApi.POST, "POST", canvas(1, "editor-tab"));
  expect(stale.status).toBe(409);
  expect(stale.body.current).toEqual({ version: 2, savedBy: "owner-tab" });
  const first = await call(canvasApi.POST, "POST", canvas(0, "editor-tab"));
  expect(first.status).toBe(409);
});
