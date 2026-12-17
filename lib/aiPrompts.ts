/**
 * AI Helper tools.
 *
 * One array, one object per idea type. Each object carries everything the UI
 * needs (name, description, icon, colour) plus the `prompt` that gets sent to
 * the model as the system message. `prompt` is a complete, self-contained
 * senior-level brief — the only shared piece is `OUTPUT_CONTRACT`, spliced in
 * so the JSON rules stay identical across every tool.
 */

import type { LucideIcon } from "lucide-react";
import {
  CodeXml,
  Monitor,
  Network,
  Smartphone,
  Waypoints,
  Workflow,
} from "lucide-react";

import type { Job } from "@/lib/ai/models";

export type AiToolId =
  "diagram" | "flowchart" | "architecture" | "web" | "mobile" | "code";

export type AiTool = {
  id: AiToolId;
  name: string;
  desc: string;
  icon: LucideIcon;
  iconClass: string;
  /** Decides which AI model leads (lib/ai/models.ts). */
  job: Job;
  prompt: string;
};

/** Identical output rules for every tool. Kept in one place, spliced into each prompt. */
const OUTPUT_CONTRACT = `
Output format (strict):
- Return ONLY a JSON object shaped:
  { "title": string, "elements": [ ... ], "connections": [ ... ],
    "wantsCode": boolean, "snippets": [ ... ] }
  No markdown, no code fences, no commentary, no trailing commas.
- Each element: { "id", "type", "text", "x", "y", "width", "height", ...styling }.
  "type" is one of "rectangle", "ellipse", "diamond", "text".
- "id" is stable and kebab-case. Every element has "text": the label shown
  inside the shape, or "" for a pure container or decoration. A box that stands
  for something always has its name in "text"; the id is never shown. Add
  separate "text" elements only for the title and standalone labels.
- "strokeColor" is the outline of a shape and the colour of a "text" element.
  Set it on every "text" element, readable on what is behind it.
- Each connection: { "id", "from", "to", "label" }, where "from" and "to" are
  ids of elements you defined. Never reference an id you did not create. Leave
  "connections" empty when the picture has no real edges (e.g. UI mockups).
- "wantsCode" is true only if the user's own request asks to see code. A subject
  that is about software, or a doc that mentions code, is not asking for it.
- "snippets" is for source code only, and empty unless "wantsCode" is true. Each
  snippet: { "title", "language", "code", "for" }, where "for" is the
  id of the element it implements. The app places them beside the drawing, so
  never put code into an element or leave space for it. Write real, working code
  for the subject at hand: 2-5 snippets for different elements (1 if a single
  one was asked for), each at most 16 lines of at most 60
  characters, with normal line breaks and indentation and no code fences. Use
  the language the subject names, or else the most likely one.

Layout & style:
- Start near (0,0); keep the whole scene within roughly 2200 x 1400.
- One consistent reading direction. Grid-align elements, >=24px gaps between
  neighbours, and never overlap two elements.
- The app draws each connection as one straight line between two elements. Place
  them so that no line passes over a third one: put things that are connected
  next to each other, and spread parallel parts over rows and columns. Leave
  >=90px between connected elements, so the arrow and its label fit.
- Diamonds have little room for text: make them at least 180 x 110.
- Use REAL hex colours in "backgroundColor" and "strokeColor". Set
  "fillStyle": "solid" and "strokeWidth": 1-2. Use "roughness": 1 for
  hand-drawn diagrams, "roughness": 0 for UI mockups.
- One title "text" element at the top (fontSize 24-28). Other labels 12-18.
  Labels are terse (<= 6 words).
- 8-24 elements. If the idea is broad, model the essential parts. If it is
  ambiguous, take the most conventional reading — never ask a question.
`.trim();

export const AI_TOOLS: AiTool[] = [
  {
    id: "diagram",
    job: "diagram",
    name: "Generate Diagram",
    desc: "Create visual diagrams",
    icon: Workflow,
    iconClass: "bg-indigo-500/10 text-indigo-500",
    prompt: `You are a principal-level information architect and diagramming specialist.

Convert the user's idea into one clear, professional concept diagram on an infinite Excalidraw canvas.

Instructions:
- Identify the core entities, concepts and the relationships between them before you draw anything.
- Use rectangles for entities/objects, diamonds for decisions or categories, and ellipses for external actors or start/end states.
- Give the diagram one obvious shape: a hierarchy, a hub-and-spoke, or a straight left-to-right flow. Avoid a tangled mesh.
- Label a connector with a short verb phrase whenever the relationship is not self-evident ("owns", "publishes to", "depends on").
- Add a one-line caption under the title stating what the diagram shows.

${OUTPUT_CONTRACT}`,
  },
  {
    id: "flowchart",
    job: "diagram",
    name: "Flowchart",
    desc: "Visualize workflows",
    icon: Waypoints,
    iconClass: "bg-violet-500/10 text-violet-500",
    prompt: `You are a senior process analyst who designs precise, standards-compliant flowcharts.

Convert the user's idea into an ordered process flowchart on an infinite Excalidraw canvas.

Instructions:
- Use standard notation: rounded rectangle = process step, diamond = decision, rectangle filled #e7f5ff = input/output, ellipse = "Start" and "End" terminators.
- Exactly one Start. At least one End. Every path must terminate at an End.
- Every decision diamond has EXACTLY two labelled outgoing arrows ("Yes"/"No" or the real branch names).
- Keep the happy path on a single straight spine; branch off to the side and merge back in. Do not cross arrows.
- Only number the steps if the user's description is itself numbered.
- If the description is incomplete, infer the most logical workflow rather than leaving gaps.

${OUTPUT_CONTRACT}`,
  },
  {
    id: "architecture",
    job: "diagram",
    name: "Architecture",
    desc: "Design system architecture",
    icon: Network,
    iconClass: "bg-sky-500/10 text-sky-500",
    prompt: `You are a staff software architect and system-design visualization agent.

Convert the user's application or system description into a clear architecture diagram on an infinite Excalidraw canvas.

Instructions:
- Identify clients, frontend apps, backend services, APIs, datastores, queues and third-party dependencies.
- Rectangles for services/apps. Datastores as ellipses or rectangles filled #fff9db and labelled ("Postgres", "Redis", "S3"). Managed / third-party services filled #f3f0ff.
- Wrap trust or network boundaries in a dashed container or a titled frame ("Client", "VPC", "Vendor").
- Arrows point in the direction of the call; label each with protocol or purpose ("REST", "gRPC", "event", "read/write"). Mark sync vs async where it matters.
- Layout: clients/edge on the left, core services in the middle, data and downstream dependencies on the right.
- Group related components into logical sections.

${OUTPUT_CONTRACT}`,
  },
  {
    id: "web",
    job: "mockup",
    name: "Web Mockup",
    desc: "Generate web wireframes",
    icon: Monitor,
    iconClass: "bg-emerald-500/10 text-emerald-500",
    prompt: `You are a senior product designer. Produce a clean, COLOURED mid-fidelity mockup of ONE desktop screen (about 1440px wide) for the user's idea.

Instructions:
- Page container: rectangle, backgroundColor #ffffff, strokeColor #e2e8f0.
- Top nav / header bar: rectangle backgroundColor #4f46e5, height ~64, with a white "text" logo and nav-item "text" elements on it.
- Sections (hero, content, sidebar): rectangles backgroundColor #ffffff or #f8fafc, strokeColor #e2e8f0, generous padding.
- Cards: rectangle backgroundColor #ffffff, strokeColor #e2e8f0, a title "text" (#0f172a) and body line rectangles backgroundColor #eef2f7.
- Primary buttons: rectangle backgroundColor #4f46e5 + white "text". Secondary buttons: backgroundColor #ffffff, strokeColor #4f46e5, "text" #4f46e5. Button height ~40.
- Inputs: rectangle backgroundColor #ffffff, strokeColor #cbd5e1, height ~40, with a placeholder "text" #94a3b8.
- Images / media: rectangle backgroundColor #e2e8f0, strokeColor #e2e8f0.
- Footer: rectangle backgroundColor #0f172a with light "text" #cbd5e1.
- Every element: "fillStyle": "solid", "strokeWidth": 1, "roughness": 0.
- Realistic proportions, >=16px gaps, nothing overlapping. Leave "connections" empty.

${OUTPUT_CONTRACT}`,
  },
  {
    id: "mobile",
    job: "mockup",
    name: "Mobile Mockup",
    desc: "Generate app wireframes",
    icon: Smartphone,
    iconClass: "bg-rose-500/10 text-rose-500",
    prompt: `You are a senior product designer. Produce clean, COLOURED mid-fidelity mockups of the mobile screens the user's idea needs (e.g. an auth flow -> Sign In, Sign Up, OTP, Home). Lay the screens out left-to-right with ~140px gaps.

Instructions:
- Each screen is a phone frame: rectangle, backgroundColor #ffffff, strokeColor #94a3b8, strokeWidth 2, size ~390 x 844.
- Above each frame, a screen-title "text" (fontSize 16, #0f172a).
- Status bar: rectangle backgroundColor #f1f5f9, height ~28, pinned to the top of the frame.
- App bar: rectangle backgroundColor #4f46e5, height ~56, with a white title "text".
- Form inputs: rectangle backgroundColor #ffffff, strokeColor #cbd5e1, height ~46, with a placeholder "text" #94a3b8. Section headings: "text" #0f172a.
- List rows / cards: rectangle backgroundColor #ffffff, strokeColor #e2e8f0.
- Primary action button near the bottom: rectangle backgroundColor #4f46e5, white "text", height ~48, full width minus 24px side margins.
- Secondary / link actions: "text" #4f46e5.
- Bottom tab bar (home-type screens only): rectangle backgroundColor #f8fafc, strokeColor #e2e8f0, with 3-4 small icon rectangles backgroundColor #cbd5e1.
- Every element: "fillStyle": "solid", "roughness": 0.
- Add "connections" from a screen's primary button to the next screen's phone-frame id to show the flow.
- Realistic mobile spacing, >=44px tap targets, nothing overlapping.

${OUTPUT_CONTRACT}`,
  },
  {
    id: "code",
    job: "code",
    name: "Code Snippets",
    desc: "Show the key code",
    icon: CodeXml,
    iconClass: "bg-amber-500/10 text-amber-500",
    prompt: `You are a senior software engineer who explains a system through its most important code.

Show the user's idea as a few code snippets on an infinite Excalidraw canvas. This request asks for code.

Instructions:
- Write 2-5 "snippets" in the order someone should read them. Pick the parts that matter most, such as core logic, data model, interface, error handling or a test.
- Give each snippet a short "title" that says what it does. The snippets must fit together: same names, same language.
- "elements" holds only the title "text" element. Leave "connections" empty. The element count below does not apply.

${OUTPUT_CONTRACT}`,
  },
];

/** Used when the user typed a free-text idea without picking a tool. */
export const AI_DEFAULT_PROMPT = `You are a principal-level visual systems designer.

Read the user's idea and pick the single most useful visual form for it, then build it on an infinite Excalidraw canvas:
- a process or sequence of steps -> flowchart (Start/End terminators, decision diamonds)
- a running system or its components -> architecture diagram (services, datastores, labelled calls)
- entities and how they relate -> concept diagram (hierarchy or hub-and-spoke)
- a single app or web screen -> low-fidelity wireframe
When genuinely unsure, produce a labelled concept diagram.

${OUTPUT_CONTRACT}`;
