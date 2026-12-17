/** What to ask, in a form every AI service understands. */
export type AiRequest = {
  system?: string;
  prompt: string;
  temperature: number;
  /** Asks for JSON in this shape (plain JSON Schema). */
  schema?: JsonSchema;
};

export type JsonSchema = {
  type: "object" | "array" | "string" | "number" | "boolean";
  properties?: Record<string, JsonSchema>;
  required?: string[];
  items?: JsonSchema;
  enum?: string[];
};

/** A piece of an answer. An empty one means the model is still thinking. */
export type AiChunk = {
  text?: string;
  /** The model had to stop before it was finished. */
  cutOff?: boolean;
};

export type AiFailure =
  | "busy" // overloaded, or out of requests for now
  | "key" // the service doesn't accept our key
  | "failed";

export class AiServiceError extends Error {
  constructor(
    readonly kind: AiFailure,
    message: string,
    /** How long the service asks to be left alone. */
    readonly retryAfterMs?: number,
  ) {
    super(message);
  }
}

export const failureOf = (status: number): AiFailure =>
  status === 429 || status >= 500
    ? "busy"
    : status === 401 || status === 402 || status === 403
      ? "key"
      : "failed";
