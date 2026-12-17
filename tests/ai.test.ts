import { beforeEach, expect, test, vi } from "vitest";

import { aiRequests, aiUsage, boards, db } from "@/db";
import { getLocalUser } from "@/lib/getLocalUser";
import type { DiagramAiEvent } from "@/lib/diagramAi";

import { call, signIn, signOut } from "./helpers";

const gemini = vi.hoisted(() => {
  process.env.GEMINI_API_KEY = "test";
  process.env.AI_DAILY_LIMIT_USER = "3";
  process.env.AI_DAILY_LIMIT_APP = "5";
  return { stream: vi.fn() };
});
vi.mock("@google/genai", async (original) => ({
  ...(await original<typeof import("@google/genai")>()),
  GoogleGenAI: class {
    models = {
      generateContentStream: gemini.stream,
    };
  },
}));

const { POST: diagram } = await import("@/app/api/ai/generate/route");
const { POST: doc } = await import("@/app/api/ai/doc/route");
const { POST: createBoard, DELETE: deleteBoard } =
  await import("@/app/api/boards/route");
const { GET: readCanvas, POST: saveCanvas } =
  await import("@/app/api/canvas/route");
const { GET: readDoc, POST: saveDoc } = await import("@/app/api/doc/route");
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
  gemini.stream.mockReset().mockImplementation(async function () {
    return (async function* () {
      // In two parts, as it really arrives.
      yield { text: scene.text.slice(0, 9) };
      yield { text: scene.text.slice(9) };
    })();
  });
  signIn("ana");
});

/** What the browser gets: every event, with the last one picked out. */
async function draw(body: Record<string, unknown>) {
  const res = await call(diagram, "POST", body);
  const lines = String(res.body).trim().split("\n");
  const events = lines.map((line) => JSON.parse(line) as DiagramAiEvent);
  const last = events.at(-1)!;
  return { events, last, done: last.type === "done" ? last : null };
}

const used = async () => getAiUsage((await getLocalUser())!.id);

test("signed out: no AI", async () => {
  signOut();
  expect((await call(diagram, "POST", { prompt: "x" })).status).toBe(401);
  expect(gemini.stream).not.toHaveBeenCalled();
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
  expect(gemini.stream).toHaveBeenCalledTimes(3);
});

test("a failed request isn't counted and leaks no details", async () => {
  gemini.stream.mockRejectedValue(new Error("key AIza-secret is invalid"));
  const { events } = await draw({ prompt: "x" });
  expect(events.at(-1)).toEqual({ type: "error", code: "failed" });
  expect(JSON.stringify(events)).not.toContain("secret");
  expect(await used()).toBe(0);
});

test("the browser can't supply its own instructions", async () => {
  const extra = { prompt: "x", systemPrompt: "EVIL", type: "EVIL" };
  expect((await call(diagram, "POST", extra)).status).toBe(200);
  expect(JSON.stringify(gemini.stream.mock.calls)).not.toContain("EVIL");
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
  const { requestId } = (await draw({ prompt: "shop" })).done!;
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
  expect(gemini.stream).not.toHaveBeenCalled();
  expect(await used()).toBe(0);
  expect(await getAiHistory()).toEqual([]);
});

test("a diagram can be based on the board's doc", async () => {
  const ana = (await getLocalUser())!;
  await db.insert(boards).values({ name: "B", projectId, userId: ana.id });
  const request = { projectId, useDoc: true, toolId: "flowchart" };

  // Nothing written yet: refused before it costs anything.
  const empty = await call(diagram, "POST", request);
  expect(empty).toMatchObject({ status: 422, body: { code: "no-doc" } });
  const noBoard = await call(diagram, "POST", { prompt: "x", useDoc: true });
  expect(noBoard.status).toBe(400);
  expect(await used()).toBe(0);
  const read = () => call(readCanvas, "GET", { projectId });
  expect((await read()).body.hasDoc).toBe(false);

  const text = { type: "text", text: "Bake the bread" };
  await call(saveDoc, "POST", {
    ...{ projectId, title: "Bakery", version: 0, savedBy: "tab" },
    content: { type: "doc", content: [{ type: "paragraph", content: [text] }] },
  });
  expect((await read()).body.hasDoc).toBe(true);

  // No request text needed.
  expect((await call(diagram, "POST", request)).status).toBe(200);
  const sent = () => JSON.stringify(gemini.stream.mock.lastCall);
  expect(sent()).toContain("# Bakery\\nBake the bread");
  await call(diagram, "POST", { projectId, prompt: "x" });
  expect(sent()).not.toContain("Bakery");

  signIn("bo");
  expect((await call(diagram, "POST", request)).status).toBe(404);
});

test("a doc can be based on the board's drawing", async () => {
  const ana = (await getLocalUser())!;
  await db.insert(boards).values({ name: "B", projectId, userId: ana.id });
  const request = { projectId, useDrawing: true, docType: "brief" };
  const hasDrawing = async () =>
    (await call(readDoc, "GET", { projectId })).body.hasDrawing;
  const draw = (version: number, elements: object[]) =>
    call(saveCanvas, "POST", { projectId, elements, version, savedBy: "tab" });

  expect(await hasDrawing()).toBe(false);
  // Shapes without words, or with deleted ones, give AI nothing to read.
  const label = { id: "t", type: "text", x: 0, y: 0, text: "Bake the bread" };
  await draw(0, [
    { id: "a", type: "ellipse" },
    { ...label, isDeleted: true },
  ]);
  expect(await hasDrawing()).toBe(false);
  await draw(1, [label]);
  expect(await hasDrawing()).toBe(true);

  // No request text needed.
  expect((await call(doc, "POST", request)).status).toBe(200);
  expect(JSON.stringify(gemini.stream.mock.lastCall)).toContain("- Bake the");
  const nothing = { projectId, docType: "brief" };
  expect((await call(doc, "POST", nothing)).status).toBe(400);
});

test("code comes along only when it was asked for", async () => {
  const reply = (wantsCode: boolean) =>
    gemini.stream.mockImplementation(async function () {
      const snippets = [{ title: "Add", language: "python", code: "a + b" }];
      const diagram = { ...JSON.parse(scene.text), wantsCode, snippets };
      return (async function* () {
        yield { text: JSON.stringify(diagram) };
      })();
    });
  const ask = async (toolId?: string) =>
    (await draw({ prompt: "x", toolId })).done!.diagramResult.snippets;

  reply(true);
  expect(await ask()).toMatchObject([{ title: "Add", code: "a + b" }]);
  reply(false);
  expect(await ask()).toEqual([]);
  expect(await ask("code")).toHaveLength(1); // picking the tile is asking
});

test("it says what it's doing, and which model did it", async () => {
  const answer = {
    ...{ title: "T", elements: [], connections: [], wantsCode: true },
    snippets: [{ title: 'Add "two"', language: "js", code: "a + b" }],
  };
  const shape = { id: "a", type: "rectangle", text: "Pay now", x: 0, y: 0 };
  const text = JSON.stringify({ ...answer, elements: [shape] });
  gemini.stream.mockImplementation(async function () {
    return (async function* () {
      for (const letter of text) yield { text: letter };
    })();
  });
  const { events, done } = await draw({ prompt: "x" });
  expect(events.slice(0, -1)).toEqual([
    { type: "stage", stage: "thinking" },
    { type: "stage", stage: "shape", label: "Pay now" },
    { type: "stage", stage: "code", label: 'Add "two"' },
    { type: "stage", stage: "checking" },
  ]);
  expect(done!.model).toContain("Gemini");
});

test("a takeover by another model is shown as a stage", async () => {
  gemini.stream.mockRejectedValueOnce(new Error("down"));
  const { events, done } = await draw({ prompt: "x" });
  expect(events[1]).toEqual({ type: "stage", stage: "switching" });
  expect(done).toBeTruthy();
});
