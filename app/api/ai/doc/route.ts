import { GoogleGenAI } from "@google/genai";
import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

import { aiRequests, canvasData, db } from "@/db";
import { MAX_AI_REQUEST_LENGTH } from "@/lib/aiErrors";
import { takeAiRequest } from "@/lib/aiLimit";
import { describeCanvas } from "@/lib/describeCanvas";
import type { DocAiErrorCode, DocAiEvent } from "@/lib/docAi";
import { buildDocPrompt, DOC_TYPES } from "@/lib/docPrompts";
import { guardBoard } from "@/lib/guardBoard";

// A long draft can take a while to stream.
export const maxDuration = 120;

// Same order and reasoning as /api/ai/generate: the steady model leads.
const MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.7-flash",
  "gemini-3.1-pro-preview",
];
const RETRY_DELAY_MS = 700;

const isBusy = (err: unknown) =>
  /\b(503|429|UNAVAILABLE|RESOURCE_EXHAUSTED|overloaded|high demand)\b/i.test(
    err instanceof Error ? err.message : String(err),
  );

const fail = (code: DocAiErrorCode, status: number) =>
  NextResponse.json({ code }, { status });

export async function POST(req: NextRequest) {
  let body: {
    projectId?: unknown;
    docType?: unknown;
    prompt?: unknown;
    useDrawing?: unknown;
  };
  try {
    body = await req.json();
  } catch {
    return fail("failed", 400);
  }

  const guard = await guardBoard(body.projectId, "edit");
  if (guard.error) return guard.error;

  // Only known document types: the browser never supplies a system prompt.
  const type = DOC_TYPES.find((t) => t.id === body.docType);
  const request = typeof body.prompt === "string" ? body.prompt.trim() : "";
  if (!type || !request || request.length > MAX_AI_REQUEST_LENGTH) {
    return fail("failed", 400);
  }
  if (!process.env.GEMINI_API_KEY) {
    console.error("GEMINI_API_KEY is not configured");
    return fail("failed", 500);
  }

  let drawing: string | null = null;
  if (body.useDrawing === true) {
    const [canvas] = await db
      .select({ elements: canvasData.elements })
      .from(canvasData)
      .where(eq(canvasData.projectId, guard.projectId));
    drawing = describeCanvas(canvas?.elements ?? []);
    if (!drawing) return fail("no-labels", 422);
  }

  const { code, refund } = await takeAiRequest(guard.user.id);
  if (code) return fail(code, 429);

  const { system, user } = buildDocPrompt(type, request, drawing);
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

  // Wait for the first words before answering, so an overloaded model can
  // still be retried or swapped for the next one.
  const start = async (model: string) => {
    const stream = await ai.models.generateContentStream({
      model,
      contents: user,
      config: {
        systemInstruction: system,
        temperature: 0.4,
        abortSignal: req.signal,
      },
    });
    const chunks = stream[Symbol.asyncIterator]();
    for (;;) {
      const { value, done } = await chunks.next();
      if (done) throw new Error("The model returned an empty response");
      if (value.text) return { chunks, first: value };
    }
  };

  let started: Awaited<ReturnType<typeof start>> | null = null;
  let lastError: unknown;
  attempts: for (const model of MODELS) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        started = await start(model);
        break attempts;
      } catch (err) {
        lastError = err;
        if (req.signal.aborted) return fail("failed", 499);
        if (!isBusy(err)) break; // a real error: try the next model
        await new Promise((r) => setTimeout(r, RETRY_DELAY_MS));
      }
    }
  }
  if (!started) {
    await refund();
    console.error("AI doc failed:", lastError);
    return isBusy(lastError) ? fail("busy", 503) : fail("failed", 502);
  }

  await db.insert(aiRequests).values({
    userId: guard.user.id,
    kind: type.name,
    prompt: request,
    projectId: guard.projectId,
  });

  // One JSON event per line. The final "done" tells the browser the draft is
  // whole; a stream that just ends was cut off.
  const { chunks, first } = started;
  const encoder = new TextEncoder();
  const line = (event: DocAiEvent) =>
    encoder.encode(`${JSON.stringify(event)}\n`);

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        let chunk: typeof first | undefined = first;
        let finishReason: string | undefined;
        while (chunk) {
          if (chunk.text) {
            controller.enqueue(line({ type: "text", text: chunk.text }));
          }
          finishReason = chunk.candidates?.[0]?.finishReason ?? finishReason;
          const next = await chunks.next();
          chunk = next.done ? undefined : next.value;
        }
        const whole = !finishReason || finishReason === "STOP";
        controller.enqueue(
          line(
            whole ? { type: "done" } : { type: "error", code: "unfinished" },
          ),
        );
        controller.close();
      } catch (err) {
        if (req.signal.aborted) return; // the person pressed Stop
        console.error("AI doc stream broke:", err);
        controller.enqueue(line({ type: "error", code: "unfinished" }));
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Accel-Buffering": "no",
    },
  });
}
