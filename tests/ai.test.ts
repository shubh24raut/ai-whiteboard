import { beforeEach, expect, test, vi } from "vitest";

import { aiRequests, aiUsage, boards, db } from "@/db";
import { getLocalUser } from "@/lib/getLocalUser";
import { call, signIn, signOut } from "./helpers";

const gemini = vi.hoisted(() => {
  process.env.GEMINI_API_KEY = "test";
  process.env.AI_DAILY_LIMIT_USER = "3";
  process.env.AI_DAILY_LIMIT_APP = "5";
  return { generate: vi.fn(), stream: vi.fn() };
});
vi.mock("@google/genai", async (original) => ({
  ...(await original<typeof import("@google/genai")>()),
  GoogleGenAI: class {
    models = {
      generateContent: gemini.generate,
      generateContentStream: gemini.stream,
    };
  },
}));

const { POST: diagram } = await import("@/app/api/ai/generate/route");
const { POST: doc } = await import("@/app/api/ai/doc/route");
const { POST: createBoard, DELETE: deleteBoard } =
  await import("@/app/api/boards/route");
const { getAiHistory } = await import("@/lib/getAiHistory");
const { getAiUsage, takeAiRequest } = await import("@/lib/aiLimit");

const projectId = "11111111-1111-4111-8111-111111111111";
const scene = {
  text: JSON.stringify({
    title: "T",
    elements: [{ id: "a", type: "rectangle", x: 0, y: 0 }],
  }),
};

beforeEach(async () => {
  await db.delete(aiRequests);
  await db.delete(aiUsage);
  await db.delete(boards);
  vi.spyOn(console, "error").mockImplementation(() => {});
  gemini.generate.mockReset().mockResolvedValue(scene);
  gemini.stream.mockReset().mockImplementation(async function () {
    return (async function* () {
      yield { text: "# Hi" };
    })();
  });
  signIn("ana");
});

const used = async () => getAiUsage((await getLocalUser())!.id);

test("signed out: no AI", async () => {
  signOut();
  expect((await call(diagram, "POST", { prompt: "x" })).status).toBe(401);
  expect(gemini.generate).not.toHaveBeenCalled();
});

test("requests sent together can't get past the limit", async () => {
  const user = (await getLocalUser())!;
  const results = await Promise.all(
    Array.from({ length: 12 }, () => takeAiRequest(user.id)),
  );
  expect(results.filter((r) => !r.code)).toHaveLength(3);
  expect(results.filter((r) => r.code === "limit")).toHaveLength(9);
});

test("the whole app has a limit too, and it isn't charged to the person", async () => {
  for (const id of ["p1", "p2"]) {
    signIn(id);
    const user = (await getLocalUser())!;
    for (let i = 0; i < 2; i++) await takeAiRequest(user.id);
  }
  signIn("p3");
  expect((await call(diagram, "POST", { prompt: "x" })).status).toBe(200);
  const refused = await call(diagram, "POST", { prompt: "x" });
  expect(refused).toMatchObject({ status: 429, body: { code: "app-limit" } });
  expect(await used()).toBe(1);
});

test("a person over the limit never reaches the AI service", async () => {
  for (let i = 0; i < 3; i++) await call(diagram, "POST", { prompt: "x" });
  const refused = await call(diagram, "POST", { prompt: "x" });
  expect(refused).toMatchObject({ status: 429, body: { code: "limit" } });
  expect(gemini.generate).toHaveBeenCalledTimes(3);
});

test("a failed request isn't counted and leaks no details", async () => {
  gemini.generate.mockRejectedValue(new Error("key AIza-secret is invalid"));
  const res = await call(diagram, "POST", { prompt: "x" });
  expect(res).toEqual({ status: 502, body: { code: "failed" } });
  expect(await used()).toBe(0);
});

test("the browser can't supply its own instructions", async () => {
  const extra = { prompt: "x", systemPrompt: "EVIL", type: "EVIL" };
  expect((await call(diagram, "POST", extra)).status).toBe(200);
  expect(JSON.stringify(gemini.generate.mock.calls)).not.toContain("EVIL");
  const unknown = await call(diagram, "POST", { prompt: "x", toolId: "evil" });
  expect(unknown.status).toBe(400);
  const long = await call(diagram, "POST", { prompt: "x".repeat(4001) });
  expect(long.status).toBe(400);
});

test("doc drafts count, and failures before the first word don't", async () => {
  const user = (await getLocalUser())!;
  await db.insert(boards).values({ name: "B", projectId, userId: user.id });
  const request = { projectId, docType: "brief", prompt: "x" };

  const ok = await call(doc, "POST", request);
  expect(ok.status).toBe(200);
  expect(ok.body).toContain('"type":"done"');
  expect(await used()).toBe(1);

  gemini.stream.mockRejectedValue(new Error("nope"));
  expect((await call(doc, "POST", request)).status).toBe(502);
  expect(await used()).toBe(1);

  // Nothing on the whiteboard: refused before it costs anything.
  const empty = await call(doc, "POST", { ...request, useDrawing: true });
  expect(empty).toMatchObject({ status: 422, body: { code: "no-labels" } });
  expect(await used()).toBe(1);
});

test("history is private and links only to the person's own board", async () => {
  const { requestId } = (await call(diagram, "POST", { prompt: "shop" })).body;
  expect(await getAiHistory()).toMatchObject([{ prompt: "shop", board: null }]);

  // Someone else can't attach that request to a board of theirs.
  signIn("bo");
  const theirs = "22222222-2222-4222-8222-222222222222";
  await call(createBoard, "POST", {
    name: "Bo's",
    projectId: theirs,
    aiRequestId: requestId,
  });
  expect(await getAiHistory()).toEqual([]);
  signIn("ana");
  expect(await getAiHistory()).toMatchObject([{ board: null }]);

  await call(createBoard, "POST", {
    name: "Shop",
    projectId,
    aiRequestId: requestId,
  });
  await call(doc, "POST", { projectId, docType: "brief", prompt: "doc" });
  const board = { projectId, name: "Shop" };
  expect(await getAiHistory()).toMatchObject([
    { prompt: "doc", board },
    { prompt: "shop", board },
  ]);

  await call(deleteBoard, "DELETE", { projectId });
  expect(await getAiHistory()).toMatchObject([
    { prompt: "doc", board: null },
    { prompt: "shop", board: null },
  ]);
});

test("a diagram for someone else's board is refused and not charged", async () => {
  const ana = (await getLocalUser())!;
  await db.insert(boards).values({ name: "B", projectId, userId: ana.id });
  signIn("bo");
  const res = await call(diagram, "POST", { prompt: "x", projectId });
  expect(res.status).toBe(404);
  expect(gemini.generate).not.toHaveBeenCalled();
  expect(await used()).toBe(0);
  expect(await getAiHistory()).toEqual([]);
});
