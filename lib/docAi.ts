import { AI_ERROR_TEXT, type AiErrorCode } from "@/lib/aiErrors";
import { AiRequestError, streamEvents } from "@/lib/aiStream";
import type { DocTypeId } from "@/lib/docPrompts";

export type DocAiErrorCode = AiErrorCode | "unfinished" | "no-labels";

/** One line of the /api/ai/doc response. */
export type DocAiEvent =
  | { type: "text"; text: string }
  | { type: "done"; model: string }
  | { type: "error"; code: DocAiErrorCode };

export class DocAiError extends Error {
  constructor(readonly code: DocAiErrorCode) {
    super(code);
  }
}

export const DOC_AI_ERROR_TEXT: Record<DocAiErrorCode, string> = {
  ...AI_ERROR_TEXT,
  unfinished:
    "The draft stopped before it was finished. You can keep or discard what arrived, or try again.",
  "no-labels":
    "AI can't find any text on the whiteboard. Add labels to the drawing, or turn off the whiteboard option.",
  failed: "AI couldn't write this draft. Try again.",
};

/**
 * Streams a draft, calling `onText` with all the Markdown so far each time more
 * arrives. Returns the name of the model that wrote it. Throws DocAiError on
 * failure, and an AbortError when stopped.
 */
export async function streamDoc(
  request: {
    projectId: string;
    docType: DocTypeId;
    prompt: string;
    useDrawing: boolean;
  },
  onText: (markdown: string) => void,
  signal: AbortSignal,
): Promise<string> {
  let markdown = "";
  try {
    const events = streamEvents<DocAiEvent>("/api/ai/doc", request, signal);
    for await (const event of events) {
      if (event.type === "done") return event.model;
      if (event.type === "error") throw new DocAiError(event.code);
      markdown += event.text;
      onText(markdown);
    }
    throw new DocAiError("unfinished"); // it just ended
  } catch (err) {
    if (!(err instanceof AiRequestError)) throw err;
    if (err.code === "broken") throw new DocAiError("unfinished");
    const known = Object.hasOwn(DOC_AI_ERROR_TEXT, err.code);
    throw new DocAiError(known ? (err.code as DocAiErrorCode) : "failed");
  }
}
