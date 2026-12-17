/**
 * Every AI model the app uses, and which one leads for each job. This is the
 * only file to change when models come and go.
 */

export type Service = "gemini" | "groq" | "openrouter";

export type Model = {
  /** The service's own name for it. */
  id: string;
  /** What people see, as in "Made with GLM 5.3". */
  name: string;
  service: Service;
  /** Reliably done within seconds, so worth starting late. */
  fast?: boolean;
  /** Thinks before answering, and how hard it should. */
  thinking?: "low" | "medium";
  /** Longer requests (in tokens) are refused, so don't send them. */
  maxRequest?: number;
};

const GLM: Model = {
  id: "z-ai/glm-5.3:free",
  name: "GLM 5.3",
  service: "openrouter",
  thinking: "low",
};
// Groq allows 8,000 tokens a minute, and the answer needs some of them.
const GPT_OSS: Model = {
  id: "openai/gpt-oss-120b",
  name: "GPT-OSS 120B",
  service: "groq",
  fast: true,
  thinking: "medium",
  maxRequest: 5000,
};
// Weaker, but with its own daily allowance.
const GPT_OSS_SMALL: Model = {
  ...GPT_OSS,
  id: "openai/gpt-oss-20b",
  name: "GPT-OSS 20B",
};
// The larger Gemini models take a minute or more to start on a free key.
const GEMINI_LITE: Model = {
  id: "gemini-3.5-flash-lite",
  name: "Gemini 3.5 Flash Lite",
  service: "gemini",
  fast: true,
};
const GEMINI_LITE_OLD: Model = {
  id: "gemini-3.1-flash-lite",
  name: "Gemini 3.1 Flash Lite",
  service: "gemini",
  fast: true,
};

export type Job = "diagram" | "code" | "mockup" | "doc";

const BACKUPS = [GPT_OSS_SMALL, GEMINI_LITE, GEMINI_LITE_OLD];

/** Best first. The next one takes over when a model can't answer. */
export const MODELS_FOR: Record<Job, Model[]> = {
  diagram: [GLM, GPT_OSS, ...BACKUPS],
  code: [GLM, GPT_OSS, ...BACKUPS],
  mockup: [GLM, GPT_OSS, ...BACKUPS],
  doc: [GPT_OSS, GLM, ...BACKUPS],
};
