import { afterEach, expect, test, vi } from "vitest";

import { streamDoc, type DocAiEvent } from "@/lib/docAi";

afterEach(() => vi.unstubAllGlobals());

const line = (event: DocAiEvent) => JSON.stringify(event) + "\n";

/** Runs streamDoc over these network chunks. */
async function read(chunks: string[]) {
  const body = new ReadableStream({
    start(controller) {
      for (const c of chunks) controller.enqueue(new TextEncoder().encode(c));
      controller.close();
    },
  });
  vi.stubGlobal("fetch", async () => new Response(body));
  let text = "";
  const error = await streamDoc(
    { projectId: "p", docType: "brief", prompt: "x", useDrawing: false },
    (markdown) => (text = markdown),
    new AbortController().signal,
  ).then(
    () => null,
    (err) => err.code,
  );
  return { text, error };
}

const a = line({ type: "text", text: "Hello " });
const b = line({ type: "text", text: "world" });
const done = line({ type: "done", model: "M" });

test("keeps the last words when they arrive together with the end", async () => {
  const whole = { text: "Hello world", error: null };
  expect(await read([a + b + done])).toEqual(whole);
  expect(await read([a, b + done])).toEqual(whole);
});

test("lines can be split anywhere", async () => {
  const all = a + b + done;
  expect(await read([...all])).toEqual({ text: "Hello world", error: null });
});

test("a stream that just ends, or reports an error, keeps what arrived", async () => {
  expect(await read([a])).toEqual({ text: "Hello ", error: "unfinished" });
  const busy = line({ type: "error", code: "busy" });
  expect(await read([a + busy])).toEqual({ text: "Hello ", error: "busy" });
});
