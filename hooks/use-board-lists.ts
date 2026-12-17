"use client";

import * as React from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";

import {
  boxAt,
  enterEdit,
  shortcutEdit,
  toggleBox,
  type TextEdit,
} from "@/lib/boardLists";

const isTextBox = (target: EventTarget | null): target is HTMLTextAreaElement =>
  target instanceof HTMLTextAreaElement &&
  target.classList.contains("excalidraw-wysiwyg");

function applyEdit(box: HTMLTextAreaElement, { from, to, insert }: TextEdit) {
  box.setSelectionRange(from, to);
  // Deprecated, but the only way that keeps the text box's own undo working.
  // It also fires the input event that Excalidraw listens to.
  const done = document.execCommand(insert ? "insertText" : "delete", false, insert); // prettier-ignore
  if (!done) {
    box.setRangeText(insert, from, to, "end");
    box.dispatchEvent(new Event("input"));
  }
}

/**
 * Bullet lists and checkboxes for Excalidraw's text: typing shortcuts inside
 * `container`, and ticking a box by clicking it.
 */
export function useBoardLists(
  container: HTMLElement | null,
  api: ExcalidrawImperativeAPI | null,
) {
  React.useEffect(() => {
    if (!container) return;

    const onInput = (event: Event) => {
      const { inputType, isComposing } = event as InputEvent;
      const box = event.target;
      if (!isTextBox(box) || isComposing) return;
      if (!inputType?.startsWith("insert") || inputType === "insertFromPaste") {
        return;
      }
      const edit = shortcutEdit(box.value, box.selectionStart);
      if (edit) applyEdit(box, edit);
    };

    const onKeyDown = (event: KeyboardEvent) => {
      const box = event.target;
      if (event.key !== "Enter" || event.isComposing || !isTextBox(box)) return;
      if (event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }
      const edit = enterEdit(box.value, box.selectionStart, box.selectionEnd);
      if (!edit) return;
      event.preventDefault();
      applyEdit(box, edit);
    };

    // Excalidraw doesn't pass these events on, so catch them on the way down.
    container.addEventListener("input", onInput, true);
    container.addEventListener("keydown", onKeyDown, true);
    return () => {
      container.removeEventListener("input", onInput, true);
      container.removeEventListener("keydown", onKeyDown, true);
    };
  }, [container]);

  React.useEffect(() => {
    if (!api) return;
    let stop = () => {};
    let cancelled = false;

    void import("@excalidraw/excalidraw").then((excalidraw) => {
      if (cancelled) return;
      const { CaptureUpdateAction, FONT_FAMILY, newElementWith } = excalidraw;
      const context = document.createElement("canvas").getContext("2d")!;
      const families = Object.entries(FONT_FAMILY);

      // Ready before the first box is typed, so its width is measured right.
      for (const [name] of families) {
        void document.fonts.load(`16px "${name}"`, "☐☑").catch(() => {});
      }

      stop = api.onPointerUp((tool, down, event) => {
        if (tool.type !== "selection" || down.drag.hasOccurred) return;
        if (event.button !== 0 || event.shiftKey) return;
        if (api.getAppState().viewModeEnabled) return;
        const hit = down.hit.element;
        if (!hit) return;

        // Wait until Excalidraw has finished handling the click.
        setTimeout(() => {
          const elements = api.getSceneElementsIncludingDeleted();
          const text = elements.find(
            (e) =>
              e.type === "text" &&
              !e.isDeleted &&
              !e.locked &&
              (e.id === hit.id || e.containerId === hit.id),
          );
          if (text?.type !== "text") return;

          const family = families.find(([, id]) => id === text.fontFamily);
          context.font = `${text.fontSize}px "${family?.[0]}", Xiaolai, "Segoe UI Emoji"`;
          const index = boxAt(
            text,
            down.origin,
            (part) => context.measureText(part).width,
          );
          if (index === null) return;

          api.updateScene({
            elements: elements.map((e) =>
              e === text
                ? newElementWith(text, {
                    text: toggleBox(text.text, index),
                    originalText: toggleBox(text.originalText, index),
                  })
                : e,
            ),
            captureUpdate: CaptureUpdateAction.IMMEDIATELY,
          });
        });
      });
    });

    return () => {
      cancelled = true;
      stop();
    };
  }, [api]);
}
