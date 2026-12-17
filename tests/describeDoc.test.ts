import { expect, test } from "vitest";

import { describeDoc } from "@/lib/describeDoc";

const text = (value: string) => ({ type: "text", text: value });
const p = (value: string) => ({ type: "paragraph", content: [text(value)] });
const item = (
  type: string,
  value: string,
  more: object[] = [],
  attrs = {},
) => ({
  ...{ type, attrs },
  content: [p(value), ...more],
});

test("nothing written", () => {
  expect(describeDoc(" ", null)).toBeNull();
  const empty = { type: "doc", content: [{ type: "paragraph" }] };
  expect(describeDoc("", empty)).toBeNull();
});

test("keeps headings, steps, checklists, tables and drafts apart", () => {
  const cell = (value: string) => ({ type: "tableCell", content: [p(value)] });
  const content = {
    type: "doc",
    content: [
      { type: "heading", attrs: { level: 2 }, content: [text("Steps")] },
      {
        type: "orderedList",
        content: [
          item("listItem", "Pay", [
            { type: "bulletList", content: [item("listItem", "by card")] },
          ]),
          item("listItem", "Ship"),
        ],
      },
      {
        type: "taskList",
        content: [
          item("taskItem", "done", [], { checked: true }),
          item("taskItem", "open", [], { checked: false }),
        ],
      },
      {
        type: "table",
        content: [{ type: "tableRow", content: [cell("Phase"), cell("Who")] }],
      },
      { type: "aiDraft", content: [p("drafted")] },
    ],
  };
  expect(describeDoc("Orders", content)).toBe(
    [
      ...["# Orders", "## Steps", "1. Pay", "  - by card", "2. Ship"],
      ...["- [x] done", "- [ ] open", "Phase | Who", "drafted"],
    ].join("\n"),
  );
});
