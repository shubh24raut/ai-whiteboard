import "server-only";

import type { Model } from "@/lib/ai/models";
import {
  AiServiceError,
  failureOf,
  type AiChunk,
  type AiRequest,
  type JsonSchema,
} from "@/lib/ai/types";

/** Groq and OpenRouter both speak OpenAI's format, with small differences. */
const SERVICES = {
  groq: {
    url: "https://api.groq.com/openai/v1/chat/completions",
    extra: (model: Model) => ({
      // The default is too short for a large diagram.
      max_completion_tokens: 8000,
      ...(model.thinking && { reasoning_effort: model.thinking }),
    }),
    // It can hold an answer to a schema, but then often fails on ours.
    json: () => ({ type: "json_object" }),
  },
  openrouter: {
    url: "https://openrouter.ai/api/v1/chat/completions",
    extra: (model: Model) => ({
      // Only companies that don't keep or train on what people send.
      provider: { data_collection: "deny" },
      ...(model.thinking && { reasoning: { effort: model.thinking } }),
    }),
    json: (schema: JsonSchema) => ({
      type: "json_schema",
      json_schema: { name: "answer", strict: false, schema },
    }),
  },
};

export async function* streamOpenAi(
  model: Model & { service: keyof typeof SERVICES },
  key: string,
  { system, prompt, temperature, schema }: AiRequest,
  signal: AbortSignal,
): AsyncGenerator<AiChunk, void, void> {
  const service = SERVICES[model.service];
  const res = await fetch(service.url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: model.id,
      messages: [
        ...(system ? [{ role: "system", content: system }] : []),
        { role: "user", content: prompt },
      ],
      temperature,
      stream: true,
      ...service.extra(model),
      ...(schema && { response_format: service.json(schema) }),
    }),
    cache: "no-store",
    signal,
  });
  if (!res.ok || !res.body) {
    const seconds = Number(res.headers.get("retry-after"));
    throw new AiServiceError(
      failureOf(res.status),
      `${res.status} ${(await res.text()).slice(0, 500)}`,
      seconds > 0 ? seconds * 1000 : undefined,
    );
  }

  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) return;
    buffer += value;
    const lines = buffer.split("\n");
    buffer = lines.pop()!; // the last line may still be incomplete
    for (const line of lines) {
      const data = /^data:\s*(\{.*)/.exec(line)?.[1];
      if (!data) continue; // blank, a comment, or the final [DONE]
      const event = JSON.parse(data) as {
        error?: { code?: unknown; message?: string };
        choices?: {
          delta?: { content?: string | null };
          finish_reason?: string | null;
        }[];
      };
      if (event.error) {
        const { code, message } = event.error;
        throw new AiServiceError(
          typeof code === "number" ? failureOf(code) : "failed",
          `${code} ${message}`,
        );
      }
      const choice = event.choices?.[0];
      if (!choice) continue;
      const reason = choice.finish_reason;
      yield {
        text: choice.delta?.content ?? undefined,
        cutOff: !!reason && reason !== "stop",
      };
    }
  }
}
