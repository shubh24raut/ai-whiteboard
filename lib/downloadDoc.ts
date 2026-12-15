import type { Editor } from "@tiptap/core";

/** The doc as Markdown, without AI drafts nobody has kept. */
export function docToMarkdown(editor: Editor, title: string) {
  const { content = [], ...doc } = editor.getJSON();
  const body = editor.markdown!.serialize({
    ...doc,
    content: content.filter((node) => node.type !== "aiDraft"),
  });
  return `${title ? `# ${title}\n\n` : ""}${body.trim()}\n`;
}

export function downloadDoc(editor: Editor, title: string) {
  const file = new Blob([docToMarkdown(editor, title)], {
    type: "text/markdown;charset=utf-8",
  });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  // Characters Windows doesn't allow in file names.
  const name = title
    .replace(/[\\/:*?"<>|]+/g, " ")
    .trim()
    .slice(0, 80);
  link.download = `${name || "Untitled document"}.md`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
