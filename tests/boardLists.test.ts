import { expect, test } from "vitest";

import {
  boxAt,
  enterEdit,
  shortcutEdit,
  toggleBox,
  type TextEdit,
} from "@/lib/boardLists";
import { describeCanvas } from "@/lib/describeCanvas";

/** Applies an edit to text in which "|" is the cursor. */
function edited(
  marked: string,
  edit: (text: string, cursor: number) => TextEdit | null,
) {
  const cursor = marked.indexOf("|");
  const text = marked.replace("|", "");
  const change = edit(text, cursor);
  if (!change) return null;
  return `${text.slice(0, change.from)}${change.insert}|${text.slice(change.to)}`;
}

test.each([
  ["- |", "• |"],
  ["* |", "• |"],
  ["[] |", "☐ |"],
  ["[ ] |", "☐ |"],
  ["[x] |", "☑ |"],
  ["[X] |", "☑ |"],
  ["one\n  - |two", "one\n  • |two"],
  ["• [ ] |", "☐ |"], // typed as "- [ ] "
  ["☐ [x] |", "☑ |"],
  ["• - |", "• |"],
  ["[x] |☐ milk", "☑ |milk"], // in front of an existing item
  ["a - |", null],
  ["-|", null],
  ["[ |", null],
  ["[y] |", null],
])("typing %j", (before, after) => {
  expect(edited(before, shortcutEdit)).toBe(after);
});

test.each([
  ["• milk|", "• milk\n• |"],
  ["  ☐ milk|\nend", "  ☐ milk\n  ☐ |\nend"],
  ["☑ done|", "☑ done\n☐ |"], // the next one isn't done yet
  ["• mi|lk", "• mi\n• |lk"],
  ["• milk\n• |", "• milk\n|"],
  ["• a\n☐ |\n• b", "• a\n|\n• b"],
  ["|• milk", null],
  ["•| milk", null],
  ["milk|", null],
])("Enter at %j", (before, after) => {
  expect(edited(before, enterEdit)).toBe(after);
});

test("Enter replaces selected text", () => {
  expect(enterEdit("• milk", 4, 6)).toEqual({ from: 4, to: 6, insert: "\n• " });
});

// Every character is 10 wide and every line 10 high.
const measure = (text: string) => text.length * 10;
const shape = (text: string, more = {}) => {
  const lines = text.split("\n");
  return {
    ...{ x: 100, y: 200, angle: 0, text, fontSize: 10, lineHeight: 1 },
    width: Math.max(...lines.map(measure)),
    height: lines.length * 10,
    textAlign: "left",
    ...more,
  };
};

test("finds the clicked checkbox", () => {
  const list = shape("☐ aaaa\nbbbb\n  ☑ c");
  expect(boxAt(list, { x: 105, y: 205 }, measure)).toBe(0);
  expect(boxAt(list, { x: 125, y: 205 }, measure)).toBeNull(); // its label
  expect(boxAt(list, { x: 105, y: 215 }, measure)).toBeNull(); // wrapped line
  expect(boxAt(list, { x: 125, y: 225 }, measure)).toBe(1); // indented
  expect(boxAt(list, { x: 105, y: 500 }, measure)).toBeNull();
  expect(boxAt(shape("a ☐ b"), { x: 125, y: 205 }, measure)).toBeNull();
});

test("finds it in centred, right-aligned and turned text", () => {
  const text = "aaaaaaaaaa\n☐ b"; // 100 and 30 wide
  const at = (x: number, y: number, more: object) =>
    boxAt(shape(text, more), { x, y }, measure);
  expect(at(140, 215, { textAlign: "center" })).toBe(0);
  expect(at(105, 215, { textAlign: "center" })).toBeNull();
  expect(at(175, 215, { textAlign: "right" })).toBe(0);
  // Upside down: the box is now top right.
  expect(at(195, 205, { angle: Math.PI })).toBe(0);
  expect(at(105, 215, { angle: Math.PI })).toBeNull();
});

test("ticks only the chosen box", () => {
  expect(toggleBox("☐ a\n☐ b\n☑ c", 1)).toBe("☐ a\n☑ b\n☑ c");
  expect(toggleBox("☐ a\n☐ b\n☑ c", 2)).toBe("☐ a\n☐ b\n☐ c");
});

test("AI sees separate items and which are done", () => {
  const text = "Shopping\n☐ oat  milk\n☑ eggs\n• bread";
  expect(describeCanvas([{ id: "t", type: "text", x: 0, y: 0, text }])).toBe(
    "Labels, top to bottom:\n- Shopping; [ ] oat milk; [x] eggs; • bread",
  );
});
