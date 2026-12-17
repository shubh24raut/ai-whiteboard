import "server-only";
import { ApiError, FinishReason, GoogleGenAI } from "@google/genai";

import type { Model } from "@/lib/ai/models";
import {
  AiServiceError,
  failureOf,
  type AiChunk,
  type AiRequest,
} from "@/lib/ai/types";

export async function* streamGemini(
  model: Model,
  key: string,
  { system, prompt, temperature, schema }: AiRequest,
  signal: AbortSignal,
): AsyncGenerator<AiChunk, void, void> {
  try {
    const ai = new GoogleGenAI({ apiKey: key });
    const stream = await ai.models.generateContentStream({
      model: model.id,
      contents: prompt,
      config: {
        systemInstruction: system,
        temperature,
        abortSignal: signal,
        // Its thoughts are never used, but they show that it's alive.
        ...(model.thinking && { thinkingConfig: { includeThoughts: true } }),
        ...(schema && {
          responseMimeType: "application/json",
          responseJsonSchema: schema,
        }),
      },
    });
    for await (const chunk of stream) {
      const reason = chunk.candidates?.[0]?.finishReason;
      yield {
        text: chunk.text,
        cutOff: !!reason && reason !== FinishReason.STOP,
      };
    }
  } catch (err) {
    if (!(err instanceof ApiError)) throw err;
    // A wrong key is a 400 here.
    const badKey = /api[ _]key/i.test(err.message);
    throw new AiServiceError(
      badKey ? "key" : failureOf(err.status),
      `${err.status} ${err.message}`,
      secondsIn(/"retryDelay":\s*"([\d.]+)s"/, err.message),
    );
  }
}

function secondsIn(pattern: RegExp, message: string) {
  const seconds = Number(pattern.exec(message)?.[1]);
  return seconds > 0 ? seconds * 1000 : undefined;
}
