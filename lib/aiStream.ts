/** An AI request that failed. `code` is the server's, or "offline" or "broken". */
export class AiRequestError extends Error {
  constructor(
    readonly code: string,
    /** Text the server wrote for the person, if any. */
    readonly shown?: string,
  ) {
    super(code);
  }
}

/**
 * Sends an AI request and reads the answer: one JSON event per line. Throws
 * AiRequestError on failure, and an AbortError when stopped.
 */
export async function* streamEvents<T>(
  url: string,
  body: object,
  signal: AbortSignal,
): AsyncGenerator<T, void, void> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  }).catch((err) => {
    if (signal.aborted) throw err;
    throw new AiRequestError("offline");
  });
  if (!res.ok || !res.body) {
    const data = await res.json().catch(() => null);
    throw new AiRequestError(String(data?.code ?? "failed"), data?.message);
  }

  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read().catch((err) => {
      if (signal.aborted) throw err;
      throw new AiRequestError("broken");
    });
    if (done) return;
    buffer += value;
    const lines = buffer.split("\n");
    buffer = lines.pop()!; // the last line may still be incomplete
    for (const line of lines) if (line) yield JSON.parse(line) as T;
  }
}
