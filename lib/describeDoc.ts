import type { JSONContent } from "@tiptap/core";

const MAX_LENGTH = 20_000;

const inline = (node: JSONContent): string =>
  node.type === "hardBreak"
    ? " "
    : (node.text ?? (node.content ?? []).map(inline).join(""));

function lines(node: JSONContent): string[] {
  const children = node.content ?? [];
  switch (node.type) {
    case "heading":
      return [`${"#".repeat(Number(node.attrs?.level) || 1)} ${inline(node)}`];
    case "paragraph":
    case "codeBlock":
      return [inline(node)];
    case "bulletList":
    case "orderedList":
    case "taskList":
      return children.flatMap((item, i) => {
        const marker =
          node.type === "orderedList"
            ? `${(Number(node.attrs?.start) || 1) + i}.`
            : node.type === "taskList"
              ? `- [${item.attrs?.checked ? "x" : " "}]`
              : "-";
        const [first = "", ...rest] = (item.content ?? []).flatMap(lines);
        return [`${marker} ${first}`, ...rest.map((line) => `  ${line}`)];
      });
    case "tableRow":
      return [children.map((cell) => lines(cell).join(" ")).join(" | ")];
    default:
      return children.flatMap(lines); // quotes, tables, cells, AI drafts
  }
}

/**
 * Turns a saved doc into plain text the AI can read, or null when it has no
 * text. Drafts are included: the person asking sees them in the doc as well.
 */
export function describeDoc(
  title: string,
  content: JSONContent | null,
): string | null {
  const body = content ? lines(content).filter((line) => line.trim()) : [];
  const text = [title.trim() && `# ${title.trim()}`, ...body]
    .filter(Boolean)
    .join("\n");
  return text ? text.slice(0, MAX_LENGTH) : null;
}
