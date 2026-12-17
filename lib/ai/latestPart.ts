import type { DiagramStage } from "@/lib/diagramAi";

const TAIL = 2000;

/** The shape or snippet that arrived last in a half-written diagram answer. */
export function latestPart(text: string): DiagramStage | null {
  // After the snippets begin, "title" names one of them. Before that it's the
  // diagram's own title, and "text" is what's on a shape.
  const codeAt = text.search(/"snippets"\s*:\s*\[/);
  const inCode = codeAt >= 0;
  const pattern = inCode
    ? /"title"\s*:\s*"((?:[^"\\]|\\.)+)"/g
    : /"text"\s*:\s*"((?:[^"\\]|\\.)+)"/g;
  const last = [
    ...text.slice(Math.max(codeAt, text.length - TAIL, 0)).matchAll(pattern),
  ].at(-1);
  if (!last) return null;
  let label: string;
  try {
    label = (JSON.parse(`"${last[1]}"`) as string).replace(/\s+/g, " ").trim();
  } catch {
    return null;
  }
  if (!label) return null;
  const short = label.length > 48 ? `${label.slice(0, 47).trimEnd()}…` : label;
  return { stage: inCode ? "code" : "shape", label: short };
}
