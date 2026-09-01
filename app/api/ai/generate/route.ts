import { GoogleGenAI, Type } from "@google/genai";
import { currentUser } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from "next/server";

import { AI_DEFAULT_PROMPT, AI_TOOLS } from "@/lib/aiPrompts";

// Primary model, then fallbacks tried in order when one is overloaded (503).
// Only 3.x models — new API keys can't call the 2.5 line anymore.
// flash-lite leads: it's stable and rarely rate-limited; 3.7-flash is the
// flagship but frequently returns 503 under load.
const MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.7-flash",
  "gemini-3.1-pro-preview",
];
const MAX_RETRIES_PER_MODEL = 2;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const isTransient = (err: unknown) => {
  const msg = err instanceof Error ? err.message : String(err);
  return /\b(503|429|UNAVAILABLE|RESOURCE_EXHAUSTED|overloaded|high demand)\b/i.test(
    msg,
  );
};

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
            enum: [
              "rectangle",
              "ellipse",
              "diamond",
              "line",
              "text",
              "frame",
            ],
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

type Body = {
  userInput?: unknown;
  type?: unknown;
  systemPrompt?: unknown;
};

export async function POST(req: NextRequest) {
  const user = await currentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!process.env.GEMINI_API_KEY) {
    return NextResponse.json(
      { error: "GEMINI_API_KEY is not configured" },
      { status: 500 },
    );
  }

  let body: Body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const userInput =
    typeof body.userInput === "string" ? body.userInput.trim() : "";
  if (!userInput) {
    return NextResponse.json(
      { error: "`userInput` is required" },
      { status: 400 },
    );
  }

  // Resolve the system prompt on the server so it can't be tampered with from
  // the client. Fall back to whatever the client sent, then to the default.
  const type = typeof body.type === "string" ? body.type : undefined;
  const systemPrompt =
    AI_TOOLS.find((t) => t.name === type)?.prompt ??
    (typeof body.systemPrompt === "string" ? body.systemPrompt : undefined) ??
    AI_DEFAULT_PROMPT;

  const finalPrompt = `${systemPrompt} User Request : ${userInput}
CANVAS GENERATION RULES:

Create a professional ${type ?? "diagram"}.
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
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

    // Walk the model list; on a transient error (503/429) back off and retry,
    // then fall through to the next model.
    let raw: string | undefined;
    let lastErr: unknown;

    outer: for (const model of MODELS) {
      for (let attempt = 0; attempt <= MAX_RETRIES_PER_MODEL; attempt++) {
        try {
          const response = await ai.models.generateContent({
            model,
            contents: finalPrompt,
            config: {
              responseMimeType: "application/json",
              responseSchema,
              temperature: 0.3,
            },
          });
          raw = response.text;
          break outer;
        } catch (err) {
          lastErr = err;
          if (!isTransient(err)) break; // real error — try the next model
          if (attempt < MAX_RETRIES_PER_MODEL) {
            await sleep(500 * 2 ** attempt); // 500ms, 1s
          }
        }
      }
    }

    if (raw === undefined) throw lastErr ?? new Error("All models failed");

    if (!raw) {
      return NextResponse.json(
        { error: "The model returned an empty response" },
        { status: 502 },
      );
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return NextResponse.json(
        { error: "The model did not return valid JSON" },
        { status: 502 },
      );
    }

    const diagramResult = parsed as {
      title?: string;
      elements?: unknown[];
      connections?: unknown[];
    };

    if (
      !Array.isArray(diagramResult.elements) ||
      diagramResult.elements.length === 0
    ) {
      return NextResponse.json(
        { error: "The model returned no drawable elements" },
        { status: 502 },
      );
    }
    diagramResult.connections ??= [];

    return NextResponse.json({ success: true, diagramResult });
  } catch (err) {
    console.error("AI generate failed:", err);
    const message =
      err instanceof Error ? err.message : "Failed to generate the scene";
    return NextResponse.json(
      { error: "Failed to generate the scene", detail: message },
      { status: 500 },
    );
  }
}
