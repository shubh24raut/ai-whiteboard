import { expect, test } from "vitest";

import { describeCanvas } from "@/lib/describeCanvas";

const box = (id: string, x: number, text: string, more = {}) => [
  { id, type: "rectangle", x, y: 0, width: 100, height: 50, ...more },
  { id: `${id}-label`, type: "text", x, y: 0, containerId: id, text, ...more },
];
const arrow = (id: string, from: number, to: number, more = {}) => ({
  ...{ id, type: "arrow", x: from, y: 25, width: to - from, height: 0 },
  ...{ points: [[0, 0], [to - from, 0]] }, // prettier-ignore
  ...more,
});

test("nothing with text on it", () => {
  expect(describeCanvas([])).toBeNull();
  expect(describeCanvas([arrow("a", 0, 10)])).toBeNull();
});

test("labels, and arrows found by where they end", () => {
  const text = describeCanvas([
    ...box("b", 300, "Pay\nnow"),
    ...box("a", 0, "Cart"),
    arrow("x", 100, 300),
    { id: "y", type: "text", x: 150, y: 0, containerId: "x", text: "next" },
  ]);
  expect(text).toBe(
    "Labels, top to bottom:\n- Cart [rectangle]\n- Pay now [rectangle]\n\nConnections:\n- Cart -> Pay now (next)",
  );
});

test("attached arrows win over position, and deleted shapes are ignored", () => {
  const text = describeCanvas([
    ...box("a", 0, "Cart"),
    ...box("b", 300, "Pay"),
    ...box("c", 600, "Secret", { isDeleted: true }),
    arrow("x", 5000, 6000, {
      startBinding: { elementId: "b" },
      endBinding: { elementId: "a" },
    }),
  ]);
  expect(text).toContain("- Pay -> Cart");
  expect(text).not.toContain("Secret");
});
