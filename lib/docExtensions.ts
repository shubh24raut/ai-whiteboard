import { getSchema, type JSONContent } from "@tiptap/core";
import { Document } from "@tiptap/extension-document";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { TableKit } from "@tiptap/extension-table";
import { Placeholder } from "@tiptap/extensions";
import { Markdown } from "@tiptap/markdown";
import { StarterKit } from "@tiptap/starter-kit";

import { AiDraft } from "@/components/custom/AiDraft";

/** Everything a doc can contain. AI output is told to use the same set. */
export const docExtensions = [
  // Drafts only sit at the top level, never inside a list, table or each other.
  Document.extend({ content: "(block | aiDraft)+" }),
  StarterKit.configure({
    document: false,
    heading: { levels: [1, 2, 3] },
    link: { openOnClick: false, defaultProtocol: "https" },
  }),
  TaskList,
  TaskItem.configure({ nested: true }),
  TableKit.configure({ table: { resizable: false } }),
  Placeholder.configure({ placeholder: "Start writing" }),
  Markdown,
  AiDraft,
];

/**
 * Throws if the editor can't read a stored doc. Tiptap would show a blank page
 * instead, and in the editor the next keystroke would save that over it.
 */
export function checkReadable(content: JSONContent | null) {
  if (content) getSchema(docExtensions).nodeFromJSON(content).check();
}
