import { expect, test } from "vitest";

import { describeCanvas } from "@/lib/describeCanvas";
import { cleanSnippets, placeCards } from "@/lib/snippets";

test("keeps code as code, whatever the model sent", () => {
  const code = "```python\r\ndef add(a, b):\n\treturn a + b\n```";
  expect(cleanSnippets([{ title: " Add ", code }, { code: 5 }, null])).toEqual([
    {
      ...{ title: "Add", language: "", for: undefined },
      code: "def add(a, b):\n    return a + b",
    },
  ]);
  expect(cleanSnippets([{ code: "  indented\nnext" }])[0].code).toBe(
    "  indented\nnext",
  );
  expect(cleanSnippets([{ code: "``` \n```" }])).toEqual([]);
  expect(cleanSnippets("nope")).toEqual([]);
  expect(cleanSnippets(Array(20).fill({ code: "x" }))).toHaveLength(6);
  const long = cleanSnippets([{ code: "x\n".repeat(500) }]);
  expect(long[0].code.split("\n")).toHaveLength(40);
});

test("cards sit beside their shape and never overlap", () => {
  const shape = (y: number) => ({ x: 0, y, width: 100, height: 50 });
  const diagram = [shape(0), shape(300)];
  const card = (beside?: ReturnType<typeof shape>, height = 200) => ({
    ...{ width: 300, height, beside },
  });
  const origin = { x: 7, y: 9 };

  expect(placeCards(diagram, [card(), card(shape(300))], origin)).toEqual([
    { x: 180, y: 0 },
    { x: 180, y: 300 },
  ]);
  // Both want the same spot: the second moves down.
  expect(placeCards(diagram, [card(shape(0)), card(shape(0))], origin)).toEqual(
    [
      { x: 180, y: 0 },
      { x: 180, y: 240 },
    ],
  );
  // Too tall for one column, and no diagram.
  expect(placeCards([], [card(undefined, 800), card()], origin)).toEqual([
    { x: 7, y: 9 },
    { x: 347, y: 9 },
  ]);
});

test("AI reads the code with its line breaks", () => {
  const text = "def add(a, b):\n    return a + b";
  const card = { id: "c", type: "text", x: 0, y: 0, text };
  expect(describeCanvas([{ ...card, customData: { code: true } }])).toBe(
    `Code:\n${text}`,
  );
});
