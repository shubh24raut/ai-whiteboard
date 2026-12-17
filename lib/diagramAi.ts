import { aiErrorCode, AI_ERROR_TEXT, type AiErrorCode } from "@/lib/aiErrors";
import type { AiToolId } from "@/lib/aiPrompts";
import { AiRequestError, streamEvents } from "@/lib/aiStream";
import type { DiagramResult } from "@/lib/diagram";

/** What the AI is doing right now. */
export type DiagramStage =
  | { stage: "reading" | "thinking" | "switching" | "checking" }
  /** A shape or snippet that just arrived. */
  | { stage: "shape" | "code"; label: string };

export type Diagram = {
  diagramResult: DiagramResult;
  requestId: number;
  /** Name of the model that made it. */
  model: string;
};

/** One line of the /api/ai/generate response. */
export type DiagramAiEvent =
  | ({ type: "stage" } & DiagramStage)
  | ({ type: "done" } & Diagram)
  | { type: "error"; code: AiErrorCode };

export class DiagramAiError extends Error {
  /** `message` is written for the person. */
  constructor(err: AiRequestError) {
    super(err.shown ?? AI_ERROR_TEXT[aiErrorCode(err)]);
  }
}

/**
 * Asks for a diagram. Throws DiagramAiError on failure, and an AbortError when
 * stopped.
 */
export async function askForDiagram(
  request: {
    prompt: string;
    toolId: AiToolId | null;
    projectId?: string;
    useDoc?: boolean;
  },
  onStage: (stage: DiagramStage) => void,
  signal: AbortSignal,
): Promise<Diagram> {
  try {
    const events = streamEvents<DiagramAiEvent>(
      "/api/ai/generate",
      request,
      signal,
    );
    for await (const event of events) {
      if (event.type === "done") return event;
      if (event.type === "error") throw new AiRequestError(event.code);
      onStage(event);
    }
    throw new AiRequestError("broken");
  } catch (err) {
    throw err instanceof AiRequestError ? new DiagramAiError(err) : err;
  }
}
