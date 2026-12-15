import "server-only";
import {
  GoogleGenAI,
  type GenerateContentConfig,
  type GenerateContentResponse,
} from "@google/genai";

/**
 * Tried in order. The "lite" models lead: they start within seconds and are
 * rarely overloaded. Every model here works on a free API key.
 */
const MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-3.5-flash",
];
/** An overloaded model may never answer, without reporting an error either. */
const MAX_SILENCE_MS = 15_000;
/** After this long, go through the models once, not twice. */
const RETRY_WITHIN_MS = 15_000;
const RETRY_DELAY_MS = 700;

type Request = { contents: string; config: GenerateContentConfig };

export const isBusy = (err: unknown) =>
  /\b(503|429|UNAVAILABLE|RESOURCE_EXHAUSTED|overloaded|high demand)\b/i.test(
    err instanceof Error ? err.message : String(err),
  );

async function* ask(
  ai: GoogleGenAI,
  model: string,
  { contents, config }: Request,
  signal: AbortSignal,
): AsyncGenerator<GenerateContentResponse, void, void> {
  const silence = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const restart = () => {
    clearTimeout(timer);
    timer = setTimeout(() => silence.abort(), MAX_SILENCE_MS);
  };

  try {
    restart();
    const stream = await ai.models.generateContentStream({
      model,
      contents,
      config: {
        ...config,
        abortSignal: AbortSignal.any([signal, silence.signal]),
      },
    });
    for await (const chunk of stream) {
      restart();
      yield chunk;
    }
  } catch (err) {
    if (silence.signal.aborted && !signal.aborted) {
      throw new Error(`UNAVAILABLE: ${model} stopped answering`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Starts an answer and waits for its first words, so that a model that is
 * overloaded or silent can still be swapped for the next one.
 * Throws when no model answers, or when `signal` is aborted.
 */
export async function streamGemini(request: Request, signal: AbortSignal) {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const startedAt = Date.now();
  let failure: unknown;

  for (let round = 0; round < 2; round++) {
    if (round > 0) {
      if (Date.now() - startedAt > RETRY_WITHIN_MS) break;
      await new Promise((r) => setTimeout(r, RETRY_DELAY_MS));
    }
    for (const model of MODELS) {
      const chunks = ask(ai, model, request, signal);
      try {
        for (;;) {
          const { value, done } = await chunks.next();
          if (done) throw new Error("The model returned an empty response");
          if (value.text) return { first: value, chunks };
        }
      } catch (err) {
        if (signal.aborted) throw err;
        console.warn(`${model} didn't answer:`, err);
        // "Busy" is the most useful thing to tell the person, so it wins.
        if (!isBusy(failure)) failure = err;
      }
    }
  }
  throw failure;
}
