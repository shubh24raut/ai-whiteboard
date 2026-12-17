import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { diagramProblems, parseDiagram } from "@/lib/ai/diagramAnswer";
import { MODELS_FOR } from "@/lib/ai/models";
import type { AiRequest } from "@/lib/ai/types";
import type { DiagramResult } from "@/lib/diagram";
import { readableOn } from "@/lib/readableOn";

const gemini = vi.hoisted(() => vi.fn());
vi.mock("@google/genai", async (original) => ({
  ...(await original<typeof import("@google/genai")>()),
  GoogleGenAI: class {
    models = { generateContentStream: gemini };
  },
}));
const { askForValue, isBusy, startAnswer, wakeAll } =
  await import("@/lib/ai/ask");
const { ApiError } = await import("@google/genai");

// What each service sends back, one entry per request. The last one repeats.
type Reply = (signal: AbortSignal) => Response | Promise<Response>;
const replies = { groq: [] as Reply[], openrouter: [] as Reply[] };
const sent: { url: string; body: Record<string, unknown> }[] = [];
const asked = () => sent.map(({ body }) => body.model);
const geminiAsked = () => gemini.mock.calls.length;

const event = (content: string | undefined, finish?: string) =>
  `data: ${JSON.stringify({ choices: [{ delta: { content }, finish_reason: finish }] })}\n\n`;
const says = (...parts: string[]) =>
  new Response(
    parts.map((p) => event(p)).join("") +
      event(undefined, "stop") +
      "data: [DONE]\n\n",
  );
const refuses = (status: number, headers = {}) =>
  new Response("no: sk-secret", { status, headers });
const silent: Reply = (signal) =>
  new Promise((_, reject) =>
    signal.addEventListener("abort", () => reject(new Error("aborted"))),
  );
const geminiSays = async () =>
  (async function* () {
    yield { text: "gemini" };
  })();

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubEnv("GEMINI_API_KEY", "g-secret");
  vi.stubEnv("GROQ_API_KEY", "gr-secret");
  vi.stubEnv("OPENROUTER_API_KEY", "sk-secret");
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  wakeAll();
  sent.length = 0;
  replies.groq = [() => says("groq")];
  replies.openrouter = [() => says("glm")];
  gemini.mockReset().mockImplementation(geminiSays);
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    sent.push({ url, body: JSON.parse(init.body as string) });
    const queue = replies[url.includes("groq") ? "groq" : "openrouter"];
    const reply = queue.length > 1 ? queue.shift()! : queue[0];
    return reply(init.signal!);
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const request: AiRequest = { prompt: "x", temperature: 0 };
const start = (signal = new AbortController().signal, asks = request) =>
  startAnswer("diagram", asks, { signal });
const ask = (problems?: (v: { n: number }) => number) =>
  askForValue("diagram", request, (t) => JSON.parse(t) as { n: number }, {
    signal: new AbortController().signal,
    problems,
  });

test("the best model for the job answers", async () => {
  const { model, first } = await start();
  expect(model).toBe(MODELS_FOR.diagram[0]);
  expect(first.text).toBe("glm");
  const doc = await startAnswer("doc", request, {
    signal: new AbortController().signal,
  });
  expect(doc.model).toBe(MODELS_FOR.doc[0]);
  expect(sent).toHaveLength(2);
});

test("companies that keep what people send are never used", async () => {
  await start();
  expect(sent[0].url).toContain("openrouter.ai");
  expect(sent[0].body.provider).toEqual({ data_collection: "deny" });
});

test("out of requests: the next one takes over, and it rests a while", async () => {
  replies.openrouter = [
    () => refuses(429, { "retry-after": "300" }),
    () => says("glm"),
  ];
  expect((await start()).first.text).toBe("groq");
  expect((await start()).first.text).toBe("groq");
  expect(sent.filter((s) => s.url.includes("openrouter"))).toHaveLength(1);

  vi.advanceTimersByTime(301_000);
  expect((await start()).first.text).toBe("glm");
});

test("a rested model is still asked when nothing else answers", async () => {
  replies.openrouter = [() => refuses(429), () => says("glm")];
  replies.groq = [() => refuses(500)];
  gemini.mockRejectedValue(new ApiError({ message: "busy", status: 503 }));
  const result = start();
  await vi.advanceTimersByTimeAsync(1000);
  expect((await result).first.text).toBe("glm");
});

test("services without a key are left out", async () => {
  vi.stubEnv("OPENROUTER_API_KEY", "");
  vi.stubEnv("GROQ_API_KEY", "");
  expect((await start()).first.text).toBe("gemini");
  expect(sent).toHaveLength(0);
  vi.stubEnv("GEMINI_API_KEY", "");
  await expect(start()).rejects.toThrow("No AI model");
});

test("a refused key skips that service, and isn't logged", async () => {
  replies.openrouter = [() => refuses(401)];
  expect((await start()).first.text).toBe("groq");
  replies.groq = [() => new Response("no: gr-secret", { status: 401 })];
  expect((await start()).first.text).toBe("gemini");
  expect(asked().filter((id) => String(id).includes("gpt-oss"))).toHaveLength(
    2,
  );
  const logs = JSON.stringify(vi.mocked(console.error).mock.calls);
  expect(logs).toContain("[key]");
  expect(logs).not.toMatch(/(sk|gr)-secret/);
});

test("a request too long for a model isn't sent to it", async () => {
  replies.openrouter = [() => refuses(429)];
  const long = { ...request, prompt: "x".repeat(40_000) };
  const { first } = await start(undefined, long);
  expect(first.text).toBe("gemini");
  expect(sent.some((s) => s.url.includes("groq"))).toBe(false);
});

test("a silent model is swapped for the next one", async () => {
  replies.openrouter = [silent];
  const result = start();
  await vi.advanceTimersByTimeAsync(15_000);
  expect((await result).first.text).toBe("groq");
});

test("a model can think for a while, but not forever", async () => {
  const encoder = new TextEncoder();
  replies.openrouter = [
    (signal) => {
      let timer: ReturnType<typeof setInterval>;
      return new Response(
        new ReadableStream({
          start(controller) {
            timer = setInterval(
              () => controller.enqueue(encoder.encode(event(undefined))),
              5000,
            );
            signal.addEventListener("abort", () => {
              clearInterval(timer);
              controller.error(new Error("aborted"));
            });
          },
        }),
      );
    },
  ];
  let done = false;
  const result = start().then((r) => ((done = true), r));
  await vi.advanceTimersByTimeAsync(55_000);
  expect(done).toBe(false);
  await vi.advanceTimersByTimeAsync(6_000);
  expect((await result).first.text).toBe("groq");
});

test("when nothing answers it gives up in time, as busy", async () => {
  replies.openrouter = [silent];
  replies.groq = [silent];
  gemini.mockImplementation(({ config }) => silent(config.abortSignal));
  const result = start().catch((err) => err);
  await vi.advanceTimersByTimeAsync(110_000);
  expect(isBusy(await result)).toBe(true);
});

test("cancelling stops at once and tries nothing else", async () => {
  replies.openrouter = [silent];
  const controller = new AbortController();
  const result = start(controller.signal).catch((err) => err);
  await vi.advanceTimersByTimeAsync(100);
  controller.abort();
  expect(await result).toBeInstanceOf(Error);
  expect(sent).toHaveLength(1);
  expect(geminiAsked()).toBe(0);
});

test("an answer cut off halfway is asked for again, from another model", async () => {
  replies.openrouter = [
    () => new Response(event('{"n":') + event("1", "length")),
  ];
  replies.groq = [() => says('{"n":', "2}")];
  const { value, model } = await ask();
  expect(value).toEqual({ n: 2 });
  expect(model.service).toBe("groq");
});

test("an error in the middle of an answer counts as cut off", async () => {
  replies.openrouter = [
    () =>
      new Response(
        event('{"n":') + 'data: {"error":{"code":502,"message":"x"}}\n\n',
      ),
  ];
  replies.groq = [() => says('{"n":2}')];
  expect((await ask()).value).toEqual({ n: 2 });
});

test("it doesn't keep starting over forever", async () => {
  replies.openrouter = [() => says("not json")];
  replies.groq = [() => says("not json")];
  await expect(ask()).rejects.toThrow("JSON");
  expect(sent).toHaveLength(3);
});

test("a poor answer gets one second chance, and the better one is kept", async () => {
  replies.openrouter = [() => says('{"n":5}')];
  replies.groq = [() => says('{"n":9}')];
  const { value, model } = await ask(({ n }) => n);
  expect(value).toEqual({ n: 5 });
  expect(model.service).toBe("openrouter");
  expect(sent).toHaveLength(2);
  // A worse failure of the second one doesn't lose the first.
  replies.groq = [() => says("not json")];
  gemini.mockRejectedValue(new Error("down"));
  expect((await ask(({ n }) => n)).value).toEqual({ n: 5 });
});

const box = (id: string, x: number, y: number, text = id) => ({
  ...{ id, type: "rectangle", x, y, width: 100, height: 50, text },
});
const edge = (from: string, to: string) => ({ id: from + to, from, to });
const problems = (d: DiagramResult) => diagramProblems(d, "diagram");

test("finds what makes a diagram hard to read", () => {
  const row = ["a", "b", "c", "d"].map((id, i) => box(id, i * 200, 0));
  const good = [edge("a", "b"), edge("b", "c"), edge("c", "d")];
  expect(problems({ elements: row, connections: good })).toBe(0);
  // A container around them is fine.
  const area = { ...box("area", -50, -50, ""), width: 900, height: 200 };
  expect(problems({ elements: [area, ...row], connections: good })).toBe(0);

  const through = [edge("a", "c"), edge("a", "d"), edge("b", "d")];
  expect(problems({ elements: row, connections: through })).toBeGreaterThan(0);
  const pile = ["a", "b", "c", "d"].map((id, i) => box(id, i * 20, 0));
  expect(problems({ elements: pile, connections: good })).toBeGreaterThan(0);
  const blank = row.map((shape) => ({ ...shape, text: "" }));
  expect(problems({ elements: blank, connections: good })).toBeGreaterThan(0);
  const labels = row.map((s) => ({ ...s, id: `${s.id}-t`, type: "text" }));
  expect(problems({ elements: [...blank, ...labels], connections: good })).toBe(
    0,
  );
  expect(problems({ elements: row, connections: [] })).toBeGreaterThan(0);
});

test("reads answers from services that don't enforce the format", () => {
  const answer = {
    ...{ title: "T", elements: [{ ...box("a", 0, 0), opacity: null }] },
    ...{ connections: null, wantsCode: false, snippets: null },
  };
  const text = "```json\n" + JSON.stringify(answer) + "\n```";
  const diagram = parseDiagram(text, "diagram");
  expect(diagram.elements[0]).not.toHaveProperty("opacity");
  expect(diagram).toMatchObject({ connections: [], snippets: [] });
  expect(() => parseDiagram(text, "code")).toThrow("no code");
});

test("text stays readable on what is behind it", () => {
  expect(readableOn("#1e1e1e", "#4f46e5")).toBe("#ffffff");
  expect(readableOn("", "#fff")).toBe("#1e1e1e");
  expect(readableOn("#1971c2", "#e7f5ff")).toBe("#1971c2");
});
