export type AiLimitCode = "limit" | "app-limit";

/** Problems any AI request can have, sent by the server as `{ code }`. */
export type AiErrorCode =
  AiLimitCode | "no-doc" | "busy" | "offline" | "failed";

export const AI_ERROR_TEXT: Record<AiErrorCode, string> = {
  limit: "You've used all your AI requests for today. You get more tomorrow.",
  "app-limit":
    "Inkline has used all its AI requests for today. Try again tomorrow.",
  "no-doc":
    "This board's doc is empty. Write something in it first, or untick the doc.",
  busy: "The AI service is busy right now. Wait a moment, then try again.",
  offline:
    "Couldn't reach the AI service. Check your connection and try again.",
  failed: "AI couldn't finish this request. Try again.",
};

/** Longest request a person can send to AI. */
export const MAX_AI_REQUEST_LENGTH = 4000;

/** Reads the code from a failed response body, whatever the server sent. */
export function aiErrorCode(data: unknown): AiErrorCode {
  const code = (data as { code?: unknown } | null)?.code;
  return typeof code === "string" && Object.hasOwn(AI_ERROR_TEXT, code)
    ? (code as AiErrorCode)
    : "failed";
}
