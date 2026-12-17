import type { Editor } from "@tiptap/core";
import { closeHistory } from "@tiptap/pm/history";
import { Fragment, type Node as DocNode } from "@tiptap/pm/model";

/** Finds an AI draft block by id, wherever edits around it have moved it. */
export function findDraft(editor: Editor, id: string) {
  let found: { pos: number; node: DocNode } | null = null;
  editor.state.doc.forEach((node, pos) => {
    if (node.type.name === "aiDraft" && node.attrs.id === id) {
      found = { pos, node };
    }
  });
  return found as { pos: number; node: DocNode } | null;
}

/**
 * Adds an empty draft after the block holding the cursor, or at the end if the
 * person hasn't placed one. `replaceId` puts it where an earlier draft was.
 */
export function insertDraft(
  editor: Editor,
  { atCursor, replaceId }: { atCursor: boolean; replaceId: string | null },
) {
  const { state, view } = editor;
  const { doc, schema } = state;
  const id = crypto.randomUUID();
  const draft = schema.nodes.aiDraft.create(
    { id },
    schema.nodes.paragraph.create(),
  );

  const previous = replaceId ? findDraft(editor, replaceId) : null;
  let from: number;
  let to: number;
  if (previous) {
    from = previous.pos;
    to = from + previous.node.nodeSize;
  } else {
    const index = atCursor ? state.selection.$to.index(0) : doc.childCount - 1;
    const block = doc.child(Math.min(index, doc.childCount - 1));
    let start = 0;
    for (let i = 0; i < Math.min(index, doc.childCount - 1); i++) {
      start += doc.child(i).nodeSize;
    }
    to = start + block.nodeSize;
    // An empty line is where the draft was meant to go, so use it up.
    const isBlank = block.type.name === "paragraph" && block.content.size === 0;
    from = isBlank ? start : to;
  }

  view.dispatch(closeHistory(state.tr).replaceWith(from, to, draft));
  const dom = view.nodeDOM(findDraft(editor, id)!.pos);
  if (dom instanceof HTMLElement) dom.scrollIntoView({ block: "nearest" });
  return id;
}

/** Shows the Markdown received so far. Returns false if the draft is gone. */
export function updateDraft(
  editor: Editor,
  id: string,
  markdown: string,
  done: boolean,
) {
  const draft = findDraft(editor, id);
  if (!draft) return false;

  const source = done ? markdown : closeMarks(withoutHalfTable(markdown));
  if (!source.trim()) return true;

  let next: Fragment;
  try {
    const json = editor.markdown!.parse(source);
    next = Fragment.fromArray(
      (json.content ?? []).map((node) => {
        const parsed = editor.schema.nodeFromJSON(node);
        parsed.check();
        return parsed;
      }),
    );
    if (!draft.node.type.validContent(next)) throw new Error("Invalid draft");
  } catch {
    // Half-arrived Markdown can be briefly invalid; the next piece fixes it.
    if (!done) return true;
    next = Fragment.from(
      source
        .split(/\n{2,}/)
        .map((text) =>
          editor.schema.nodes.paragraph.create(
            null,
            editor.schema.text(text.replace(/\s*\n\s*/g, " ").trim() || " "),
          ),
        ),
    );
  }

  // Blocks that haven't changed stay put, so the text doesn't flicker.
  const current = draft.node.content;
  let same = 0;
  let offset = 0;
  while (
    same < current.childCount &&
    same < next.childCount &&
    current.child(same).eq(next.child(same))
  ) {
    offset += current.child(same).nodeSize;
    same += 1;
  }
  if (same === current.childCount && same === next.childCount) return true;

  editor.view.dispatch(
    editor.state.tr
      .replaceWith(
        draft.pos + 1 + offset,
        draft.pos + draft.node.nodeSize - 1,
        next.cut(offset),
      )
      .setMeta("addToHistory", false),
  );
  return true;
}

/**
 * Turns a draft into normal text. If the doc has no title yet, the draft's
 * leading heading becomes it; the new title is returned.
 */
export function keepDraft(editor: Editor, id: string, title: string) {
  const draft = findDraft(editor, id);
  if (!draft) return null;

  let content = draft.node.content;
  let newTitle: string | null = null;
  const first = content.firstChild;
  if (first?.type.name === "heading" && first.attrs.level === 1) {
    const heading = first.textContent.trim();
    if (!title.trim()) newTitle = heading;
    if (newTitle !== null || heading === title.trim()) {
      content = content.cut(first.nodeSize);
    }
  }

  replaceDraft(editor, draft, content);
  return newTitle;
}

export function discardDraft(editor: Editor, id: string) {
  const draft = findDraft(editor, id);
  if (draft) replaceDraft(editor, draft, Fragment.empty);
}

export function isDraftEmpty(editor: Editor, id: string) {
  const draft = findDraft(editor, id);
  return !!draft && draft.node.content.size <= 2; // one empty paragraph
}

function replaceDraft(
  editor: Editor,
  { pos, node }: { pos: number; node: DocNode },
  content: Fragment,
) {
  const { state, view } = editor;
  const onlyBlock = state.doc.childCount === 1;
  const replacement =
    content.size === 0 && onlyBlock
      ? Fragment.from(state.schema.nodes.paragraph.create())
      : content;
  view.dispatch(
    closeHistory(state.tr).replaceWith(pos, pos + node.nodeSize, replacement),
  );
}

/** Finishes bold text and code that are still being written, or marks show. */
function closeMarks(markdown: string) {
  const text = markdown.trimEnd();
  const line = text.slice(text.lastIndexOf("\n") + 1);
  if (line.startsWith("```")) return text;
  const open = (mark: string) => line.split(mark).length % 2 === 0;
  if (open("`")) return line.endsWith("`") ? text.slice(0, -1) : `${text}\``;
  if (!open("**")) return text;
  return line.endsWith("**") ? text.slice(0, -2) : `${text}**`;
}

/** Holds back a table until it has a header and divider, and partial rows. */
function withoutHalfTable(markdown: string) {
  const lines = markdown.split("\n");
  if (lines[lines.length - 1].trimStart().startsWith("|")) lines.pop();
  let rows = 0;
  while (
    rows < lines.length &&
    lines[lines.length - 1 - rows].trimStart().startsWith("|")
  ) {
    rows += 1;
  }
  return (rows === 1 ? lines.slice(0, -1) : lines).join("\n");
}
