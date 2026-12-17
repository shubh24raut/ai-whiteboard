import type { AiToolId } from "@/lib/aiPrompts";
import type { DiagramStage } from "@/lib/diagramAi";
import type { DocTypeId } from "@/lib/docPrompts";

/** What to tell someone who is waiting for AI. */
export type AiStatusText = {
  text: string;
  /** One of many quick updates: shown, but not read out. */
  detail?: boolean;
};

export function diagramStatus(stage: DiagramStage): AiStatusText {
  switch (stage.stage) {
    case "reading":
      return { text: "Reading your doc…" };
    case "thinking":
      return { text: "Thinking it through…" };
    case "switching":
      return { text: "Asking another AI model…" };
    case "checking":
      return { text: "Checking the layout…" };
    case "shape":
      return { text: `Adding ${stage.label}…`, detail: true };
    case "code":
      return { text: `Writing code: ${stage.label}…`, detail: true };
  }
}

/** Shown in turn while a model thinks and there is no news. */
const DIAGRAM_WAITING: Record<AiToolId, string[]> = {
  diagram: [
    "Finding the main ideas…",
    "Working out how they connect…",
    "Planning the layout…",
  ],
  flowchart: [
    "Putting the steps in order…",
    "Working out the decisions…",
    "Making sure every path ends somewhere…",
  ],
  architecture: [
    "Listing the services…",
    "Working out who talks to whom…",
    "Arranging clients, services and data…",
  ],
  web: [
    "Sketching the page…",
    "Deciding what comes first…",
    "Lining up the sections…",
  ],
  mobile: [
    "Choosing the screens…",
    "Placing the main buttons…",
    "Connecting the screens…",
  ],
  code: [
    "Picking the parts that matter…",
    "Choosing names that fit together…",
    "Looking for edge cases…",
  ],
};
export const diagramWaiting = (tool: AiToolId | null) =>
  DIAGRAM_WAITING[tool ?? "diagram"];

export const DOC_WAITING: Record<DocTypeId, string[]> = {
  brief: [
    "Pinning down the problem…",
    "Drawing the line around scope…",
    "Outlining the sections…",
  ],
  notes: [
    "Sorting out the decisions…",
    "Collecting the action items…",
    "Outlining the sections…",
  ],
  spec: [
    "Working out the design…",
    "Looking for edge cases…",
    "Outlining the sections…",
  ],
  plan: [
    "Splitting the work into phases…",
    "Looking for risks…",
    "Outlining the sections…",
  ],
};

/** Follows a draft by its latest heading. */
export function docStatus(markdown: string): AiStatusText | null {
  const heading = [...markdown.matchAll(/^#{1,3} +(.+)\n/gm)].at(-1)?.[1];
  if (!heading) return null;
  return {
    text: `Writing ${heading.replace(/[*_`]/g, "").trim()}…`,
    detail: true,
  };
}
