import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { AutoSaver, SaveRefusedError } from "@/lib/autoSaver";

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal("document", new EventTarget());
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const setup = () => {
  const send = vi.fn<(value: string) => Promise<void>>(async () => {});
  return { send, saver: new AutoSaver(send, 1000, 3000) };
};

test("waits for a pause, then saves only the newest content", async () => {
  const { send, saver } = setup();
  saver.queue("a");
  await vi.advanceTimersByTimeAsync(500);
  saver.queue("b");
  await vi.advanceTimersByTimeAsync(999);
  expect(send).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(send.mock.calls).toEqual([["b"]]);
  expect(saver.status).toBe("saved");
  expect(saver.pending).toBeNull();
});

test("someone who never pauses is still saved regularly", async () => {
  const { send, saver } = setup();
  for (let i = 0; i < 8; i++) {
    saver.queue(String(i));
    await vi.advanceTimersByTimeAsync(500);
  }
  expect(send).toHaveBeenCalled();
});

test("a failed save is retried with the newest content", async () => {
  const { send, saver } = setup();
  send.mockRejectedValueOnce(new Error("offline"));
  saver.queue("a");
  expect(await saver.flush()).toBe(false);
  expect(saver.status).toBe("retrying");
  expect(saver.pending).toBe("a");
  saver.queue("b");
  await vi.advanceTimersByTimeAsync(2000);
  expect(send.mock.lastCall).toEqual(["b"]);
  expect(saver.status).toBe("saved");
});

test("changes made while saving are saved next", async () => {
  const { send, saver } = setup();
  let finish = () => {};
  send.mockImplementationOnce(() => new Promise((done) => (finish = done)));
  saver.queue("a");
  void saver.flush();
  saver.queue("b");
  finish();
  await vi.advanceTimersByTimeAsync(1000);
  expect(send.mock.calls).toEqual([["a"], ["b"]]);
});

test("content the server refuses isn't sent over and over", async () => {
  const { send, saver } = setup();
  send.mockRejectedValue(new SaveRefusedError("Too large"));
  saver.queue("a");
  await saver.flush();
  await vi.advanceTimersByTimeAsync(120_000);
  expect(send).toHaveBeenCalledTimes(1);
  expect(saver).toMatchObject({ status: "failed", message: "Too large" });
});

test("a conflict waits for the person, then saves or lets go", async () => {
  const { send, saver } = setup();
  send.mockRejectedValueOnce(new SaveRefusedError("Changed", true));
  saver.queue("a");
  await saver.flush();
  saver.queue("b");
  await vi.advanceTimersByTimeAsync(120_000);
  expect(send).toHaveBeenCalledTimes(1);
  expect(saver.status).toBe("conflict");

  await saver.resume();
  expect(send.mock.lastCall).toEqual(["b"]);

  saver.queue("c");
  saver.discard();
  await vi.advanceTimersByTimeAsync(120_000);
  expect(send).toHaveBeenCalledTimes(2);
  expect(saver.pending).toBeNull();
});
