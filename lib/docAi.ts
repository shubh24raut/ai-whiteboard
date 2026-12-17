import { AI_ERROR_TEXT, type AiErrorCode } from "@/lib/aiErrors";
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
 * arrives. Throws DocAiError on failure, and an AbortError when stopped.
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
) {
  const res = await fetch("/api/ai/doc", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
    signal,
  }).catch((err) => {
    if (signal.aborted) throw err;
    throw new DocAiError("offline");
  });

  if (!res.ok || !res.body) {
    const data = await res.json().catch(() => null);
    const known = data?.code && data.code in DOC_AI_ERROR_TEXT;
    throw new DocAiError(known ? data.code : "failed");
  }

  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  let markdown = "";
  for (;;) {
    const { value, done } = await reader.read().catch((err) => {
      if (signal.aborted) throw err;
      throw new DocAiError("unfinished");
    });
    if (done) throw new DocAiError("unfinished");

    buffer += value;
    const lines = buffer.split("\n");
    buffer = lines.pop()!; // the last line may still be incomplete
    let end: Exclude<DocAiEvent, { type: "text" }> | null = null;
    for (const line of lines) {
      if (!line) continue;
      const event = JSON.parse(line) as DocAiEvent;
      if (event.type === "text") markdown += event.text;
      else end = event;
    }
    // Before ending: the last words often arrive together with "done".
    onText(markdown);
    if (end?.type === "error") throw new DocAiError(end.code);
    if (end) return;
  }
}
