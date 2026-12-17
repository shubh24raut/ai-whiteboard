import "server-only";

import { streamGemini } from "@/lib/ai/gemini";
import { MODELS_FOR, type Job, type Model } from "@/lib/ai/models";
import { streamOpenAi } from "@/lib/ai/openaiCompatible";
import { AiServiceError, type AiChunk, type AiRequest } from "@/lib/ai/types";

/** An overloaded model may never answer, without reporting an error either. */
const MAX_SILENCE_MS = 15_000;
/** Longest a model may think before its first words. */
const MAX_THINKING_MS = 60_000;
/** After this long, only models that are done within seconds get a turn. */
const ONLY_FAST_AFTER_MS = 45_000;
/** A slow model has to be done by now, so that a fast one still has time. */
const SLOW_UNTIL_MS = 85_000;
/** The host stops the route at 120 s. */
const ALL_UNTIL_MS = 110_000;
/** After this long, go through the models once, not twice. */
const RETRY_WITHIN_MS = 15_000;
const RETRY_DELAY_MS = 700;
const REST_MS = 60_000;

const KEYS = {
  gemini: "GEMINI_API_KEY",
  groq: "GROQ_API_KEY",
  openrouter: "OPENROUTER_API_KEY",
} as const;

const keyFor = ({ service }: Model) => process.env[KEYS[service]];

export const hasAi = () =>
  Object.values(KEYS).some((name) => !!process.env[name]);

export const isBusy = (err: unknown) =>
  err instanceof AiServiceError && err.kind === "busy";

/**
 * Models that are out of requests, and until when. Each server process keeps
 * its own list: forgetting it only costs one quick refusal.
 */
const resting = new Map<string, number>();
export const wakeAll = () => resting.clear();

/** Rested models still get a turn when all else fails, so they go last. */
function inOrder(models: Model[]) {
  const rests = (m: Model) => Number((resting.get(m.id) ?? 0) > Date.now());
  return [...models].sort((a, b) => rests(a) - rests(b));
}

/** About four letters to a token. */
const sizeOf = ({ system = "", prompt, schema }: AiRequest) =>
  (system.length + prompt.length + JSON.stringify(schema ?? "").length) / 4;

function report(model: Model, err: unknown) {
  const key = keyFor(model);
  const message = err instanceof Error ? err.message : String(err);
  const kind = err instanceof AiServiceError ? err.kind : "failed";
  // Services like to repeat the key they refuse.
  const safe = key ? message.replaceAll(key, "[key]") : message;
  const log = kind === "key" ? console.error : console.warn;
  log(`${model.name} (${kind}): ${safe.slice(0, 300)}`);
}

/** The model's answer, given up on when it takes too long. */
async function* answer(
  model: Model,
  request: AiRequest,
  signal: AbortSignal,
  until: number,
): AsyncGenerator<AiChunk, void, void> {
  const tooSlow = new AbortController();
  const giveUp = () => tooSlow.abort();
  const timers = {
    end: setTimeout(giveUp, Math.max(until - Date.now(), 0)),
    thinking: setTimeout(giveUp, MAX_THINKING_MS),
    silence: setTimeout(giveUp, MAX_SILENCE_MS),
  };
  const both = AbortSignal.any([signal, tooSlow.signal]);
  const key = keyFor(model)!;
  const { service } = model;

  try {
    const chunks =
      service === "gemini"
        ? streamGemini(model, key, request, both)
        : streamOpenAi({ ...model, service }, key, request, both);
    for await (const chunk of chunks) {
      clearTimeout(timers.silence);
      timers.silence = setTimeout(giveUp, MAX_SILENCE_MS);
      if (chunk.text) clearTimeout(timers.thinking);
      yield chunk;
    }
    both.throwIfAborted(); // some streams just end when stopped
  } catch (err) {
    if (tooSlow.signal.aborted && !signal.aborted) {
      throw new AiServiceError("busy", "took too long");
    }
    throw err;
  } finally {
    Object.values(timers).forEach(clearTimeout);
  }
}

type Options = {
  signal: AbortSignal;
  /** Called with each model that gets a turn. */
  onModel?: (model: Model) => void;
};

/**
 * Starts an answer and waits for its first words, so that a model that is out
 * of requests, overloaded or silent can still be swapped for the next one.
 * Throws when no model answers, or when `signal` is aborted.
 */
export async function startAnswer(
  job: Job,
  request: AiRequest,
  { signal, onModel }: Options,
  startedAt = Date.now(),
  tried: Model[] = [],
) {
  const size = sizeOf(request);
  const models = MODELS_FOR[job].filter(
    (m) => keyFor(m) && size <= (m.maxRequest ?? Infinity),
  );
  if (!models.length) throw new Error("No AI model is available");
  const badKeys = new Set<string>();
  let failure: unknown;

  for (let round = 0; round < 2; round++) {
    if (round > 0) {
      if (Date.now() - startedAt > RETRY_WITHIN_MS) break;
      await new Promise((r) => setTimeout(r, RETRY_DELAY_MS));
    }
    for (const model of inOrder(models)) {
      const elapsed = Date.now() - startedAt;
      if (tried.includes(model) || badKeys.has(model.service)) continue;
      if (elapsed > ONLY_FAST_AFTER_MS && !model.fast) continue;
      if (elapsed > ALL_UNTIL_MS) break;

      onModel?.(model);
      const until = startedAt + (model.fast ? ALL_UNTIL_MS : SLOW_UNTIL_MS);
      const chunks = answer(model, request, signal, until);
      try {
        for (;;) {
          const { value, done } = await chunks.next();
          if (done) throw new Error("The model returned an empty response");
          if (value.text) return { model, first: value, chunks };
        }
      } catch (err) {
        if (signal.aborted) throw err;
        report(model, err);
        if (err instanceof AiServiceError) {
          if (err.kind === "key") badKeys.add(model.service);
          if (err.kind === "busy") {
            resting.set(model.id, Date.now() + (err.retryAfterMs ?? REST_MS));
          }
        }
        // "Busy" is the most useful thing to tell the person, so it wins.
        if (!isBusy(failure)) failure = err;
      }
    }
  }
  throw failure ?? new Error("No AI model is available");
}

const MAX_ANSWERS = 3;

/**
 * Waits for a whole answer and turns it into a value with `parse`, which throws
 * if it's unusable. Nobody has seen the answer yet, so it can then start over
 * with the next model. With `accept`, a usable but poor answer also gets one
 * second chance, and the better of the two is kept.
 */
export async function askForValue<T>(
  job: Job,
  request: AiRequest,
  parse: (text: string) => T,
  {
    onText,
    problems = () => 0,
    ...options
  }: Options & {
    /** Called with all the text so far, each time more arrives. */
    onText?: (text: string) => void;
    /** How much is wrong with an answer. 0 is good. */
    problems?: (value: T) => number;
  },
): Promise<{ value: T; model: Model }> {
  const startedAt = Date.now();
  const tried: Model[] = [];
  let best: { value: T; model: Model; problems: number } | null = null;
  let failure: unknown;

  while (tried.length < MAX_ANSWERS) {
    let model: Model | undefined;
    try {
      const started = await startAnswer(
        job,
        request,
        options,
        startedAt,
        tried,
      );
      model = started.model;
      let text = started.first.text!;
      let cutOff = started.first.cutOff;
      onText?.(text);
      for await (const chunk of started.chunks) {
        text += chunk.text ?? "";
        cutOff ||= chunk.cutOff;
        if (chunk.text) onText?.(text);
      }
      if (cutOff) throw new Error("The answer was cut off");

      const value = parse(text);
      const found = { value, model, problems: problems(value) };
      const enough = !!best || Date.now() - startedAt > ONLY_FAST_AFTER_MS;
      if (!best || found.problems < best.problems) best = found;
      if (enough || best.problems === 0) return best;
    } catch (err) {
      if (options.signal.aborted) throw err;
      failure ??= err;
      if (!model) break; // nobody left to ask
      report(model, err);
    }
    tried.push(model);
  }
  if (best) return best;
  throw failure;
}
