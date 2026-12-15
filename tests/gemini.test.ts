import { afterEach, beforeEach, expect, test, vi } from "vitest";

type Call = { model: string; config: { abortSignal: AbortSignal } };
const stream = vi.hoisted(() => vi.fn());
vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    models = { generateContentStream: stream };
  },
}));
const { askGemini, isBusy, streamGemini } = await import("@/lib/gemini");

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, "warn").mockImplementation(() => {});
  stream.mockReset();
});
afterEach(() => void vi.useRealTimers());

const silent = ({ config }: Call) =>
  new Promise((_, reject) =>
    config.abortSignal.addEventListener("abort", () =>
      reject(new Error("This operation was aborted")),
    ),
  );
const answer = async () =>
  (async function* () {
    yield { text: "hi" };
  })();
const models = () => stream.mock.calls.map(([call]) => (call as Call).model);
const start = (signal = new AbortController().signal) =>
  streamGemini({ contents: "x", config: {} }, signal);

test("a model that never answers is swapped for the next one", async () => {
  stream.mockImplementationOnce(silent).mockImplementation(answer);
  const result = start();
  await vi.advanceTimersByTimeAsync(15_000);
  expect((await result).first.text).toBe("hi");
  expect(new Set(models()).size).toBe(2);
});

test("an overloaded model is skipped at once", async () => {
  stream.mockRejectedValueOnce(new Error("503")).mockImplementation(answer);
  expect((await start()).first.text).toBe("hi");
});

test("when nothing answers it gives up within a minute, as busy", async () => {
  stream.mockImplementation(silent);
  const result = start().catch((err) => err);
  await vi.advanceTimersByTimeAsync(60_000);
  expect(isBusy(await result)).toBe(true);
  expect(stream).toHaveBeenCalledTimes(3);
});

test("cancelling stops at once and tries nothing else", async () => {
  stream.mockImplementation(silent);
  const controller = new AbortController();
  const result = start(controller.signal).catch((err) => err);
  await vi.advanceTimersByTimeAsync(100);
  controller.abort();
  expect(await result).toBeInstanceOf(Error);
  expect(stream).toHaveBeenCalledTimes(1);
});

const cutOff = async () =>
  (async function* () {
    yield { text: '{"a":' };
    throw new Error("Incomplete JSON segment at the end");
  })();
const whole = async () =>
  (async function* () {
    yield { text: '{"a":' };
    yield { text: "1}" };
  })();
const ask = () =>
  askGemini(
    { contents: "x", config: {} },
    new AbortController().signal,
    JSON.parse,
  );

test("an answer cut off halfway is asked for again, from another model", async () => {
  stream.mockImplementationOnce(cutOff).mockImplementation(whole);
  expect(await ask()).toEqual({ a: 1 });
  expect(new Set(models()).size).toBe(2);
});

test("it doesn't keep starting over forever", async () => {
  stream.mockImplementation(cutOff);
  await expect(ask()).rejects.toThrow("Incomplete");
  expect(stream).toHaveBeenCalledTimes(3);
});
