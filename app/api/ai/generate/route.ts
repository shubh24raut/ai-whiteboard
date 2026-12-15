import { Type } from "@google/genai";
import { NextRequest, NextResponse } from "next/server";

import { aiRequests, db } from "@/db";
import { MAX_AI_REQUEST_LENGTH, type AiErrorCode } from "@/lib/aiErrors";
import { takeAiRequest } from "@/lib/aiLimit";
import { AI_DEFAULT_PROMPT, AI_TOOLS } from "@/lib/aiPrompts";
import { isBusy, streamGemini } from "@/lib/gemini";
import { getLocalUser } from "@/lib/getLocalUser";
import { guardBoard } from "@/lib/guardBoard";

// A large diagram can take a while to come back.
export const maxDuration = 120;

// Forces the model to return { title, elements, connections }:
//  - elements   = the shapes / text nodes (Excalidraw-style skeletons)
//  - connections = the edges between nodes, referenced by node id
// Keep the element fields in sync with what `convertToExcalidrawElements` understands.
const responseSchema = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING },
    elements: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          type: {
            type: Type.STRING,
            enum: ["rectangle", "ellipse", "diamond", "text"],
          },
          x: { type: Type.NUMBER },
          y: { type: Type.NUMBER },
          width: { type: Type.NUMBER },
          height: { type: Type.NUMBER },
          // text nodes
          text: { type: Type.STRING },
          fontSize: { type: Type.NUMBER },
          fontFamily: { type: Type.NUMBER },
          // styling
          backgroundColor: { type: Type.STRING },
          strokeColor: { type: Type.STRING },
          strokeWidth: { type: Type.NUMBER },
          strokeStyle: {
            type: Type.STRING,
            enum: ["solid", "dashed", "dotted"],
          },
          fillStyle: {
            type: Type.STRING,
            enum: ["hachure", "cross-hatch", "solid"],
          },
          roughness: { type: Type.NUMBER },
          opacity: { type: Type.NUMBER },
        },
        required: ["id", "type", "x", "y"],
        propertyOrdering: [
          "id",
          "type",
          "x",
          "y",
          "width",
          "height",
          "text",
          "fontSize",
          "fontFamily",
          "backgroundColor",
          "strokeColor",
          "strokeWidth",
          "strokeStyle",
          "fillStyle",
          "roughness",
          "opacity",
        ],
      },
    },
    connections: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          from: { type: Type.STRING },
          to: { type: Type.STRING },
          label: { type: Type.STRING },
        },
        required: ["id", "from", "to"],
        propertyOrdering: ["id", "from", "to", "label"],
      },
    },
  },
  required: ["elements", "connections"],
  propertyOrdering: ["title", "elements", "connections"],
};

const fail = (code: AiErrorCode, status: number) =>
  NextResponse.json({ code }, { status });

export async function POST(req: NextRequest) {
  const user = await getLocalUser();
  if (!user) return fail("failed", 401);

  let body: { prompt?: unknown; toolId?: unknown; projectId?: unknown };
  try {
    body = await req.json();
  } catch {
    return fail("failed", 400);
  }

  const request = typeof body.prompt === "string" ? body.prompt.trim() : "";
  if (!request || request.length > MAX_AI_REQUEST_LENGTH) {
    return fail("failed", 400);
  }
  // Only known tools: the browser never supplies a system prompt. No tool at
  // all is fine, and lets the model pick the form.
  const tool = AI_TOOLS.find((t) => t.id === body.toolId);
  if (body.toolId != null && !tool) return fail("failed", 400);

  if (!process.env.GEMINI_API_KEY) {
    console.error("GEMINI_API_KEY is not configured");
    return fail("failed", 500);
  }

  // The board the diagram is for, if it exists already.
  let projectId: string | null = null;
  if (body.projectId != null) {
    const guard = await guardBoard(body.projectId, "edit");
    if (guard.error) return guard.error;
    projectId = guard.projectId;
  }

  const { code, refund } = await takeAiRequest(user.id);
  if (code) return fail(code, 429);

  const finalPrompt = `${tool?.prompt ?? AI_DEFAULT_PROMPT} User Request : ${request}
CANVAS GENERATION RULES:

Create a professional ${tool?.name ?? "diagram"}.
Coordinate system starts from x=0 y=0.
Every element must contain:
- unique id
- type
- x
- y
Add width and height whenever applicable.
Use appropriate:
- backgroundColor
- strokeColor
- strokeWidth
- fillStyle
- roughness
- opacity
- font settings
Use hex colors.
Avoid overlapping elements.
Keep enough spacing between elements.
Put the nodes in "elements" and the edges in "connections".
Every connection needs "from" and "to" set to real element ids, plus a short "label".
Do not include markdown.`;

  try {
    const { first, chunks } = await streamGemini(
      {
        contents: finalPrompt,
        config: {
          responseMimeType: "application/json",
          responseSchema,
          temperature: 0.3,
        },
      },
      req.signal,
    );
    let raw = first.text!;
    for await (const chunk of chunks) raw += chunk.text ?? "";

    const diagramResult = JSON.parse(raw) as {
      title?: string;
      elements?: unknown[];
      connections?: unknown[];
    };
    if (!diagramResult.elements?.length) {
      throw new Error("The model returned no drawable elements");
    }
    diagramResult.connections ??= [];

    const [{ id: requestId }] = await db
      .insert(aiRequests)
      .values({
        userId: user.id,
        kind: tool?.name ?? "Diagram",
        prompt: request,
        projectId,
      })
      .returning({ id: aiRequests.id });
    return NextResponse.json({ diagramResult, requestId });
  } catch (err) {
    if (req.signal.aborted) return fail("failed", 499); // cancelled
    console.error("AI generate failed:", err);
    await refund();
    return isBusy(err) ? fail("busy", 503) : fail("failed", 502);
  }
}
