import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

import { aiRequests, canvasData, db } from "@/db";
import { MAX_AI_REQUEST_LENGTH } from "@/lib/aiErrors";
import { takeAiRequest } from "@/lib/aiLimit";
import { describeCanvas } from "@/lib/describeCanvas";
import type { DocAiErrorCode, DocAiEvent } from "@/lib/docAi";
import { buildDocPrompt, DOC_TYPES } from "@/lib/docPrompts";
import { isBusy, streamGemini } from "@/lib/gemini";
import { guardBoard } from "@/lib/guardBoard";

// A long draft can take a while to stream.
export const maxDuration = 120;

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
  // With the whiteboard as the source, there is no need to say more.
  const useDrawing = body.useDrawing === true;
  const request =
    (typeof body.prompt === "string" ? body.prompt.trim() : "") ||
    (useDrawing ? "Write about what this board's drawing shows." : "");
  if (!type || !request || request.length > MAX_AI_REQUEST_LENGTH) {
    return fail("failed", 400);
  }
  if (!process.env.GEMINI_API_KEY) {
    console.error("GEMINI_API_KEY is not configured");
    return fail("failed", 500);
  }

  let drawing: string | null = null;
  if (useDrawing) {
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

  let started: Awaited<ReturnType<typeof streamGemini>>;
  try {
    started = await streamGemini(
      {
        contents: user,
        config: { systemInstruction: system, temperature: 0.4 },
      },
      req.signal,
    );
  } catch (err) {
    if (req.signal.aborted) return fail("failed", 499);
    await refund();
    console.error("AI doc failed:", err);
    return isBusy(err) ? fail("busy", 503) : fail("failed", 502);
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
        let chunk: typeof first | void = first;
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
