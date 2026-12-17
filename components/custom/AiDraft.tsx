"use client";

import * as React from "react";
import { mergeAttributes, Node } from "@tiptap/core";
import {
  NodeViewContent,
  NodeViewWrapper,
  ReactNodeViewRenderer,
  type NodeViewProps,
} from "@tiptap/react";
import { Check, Sparkles, Square, Trash2 } from "lucide-react";

import { AiStatus } from "@/components/custom/AiStatus";
import { Button } from "@/components/ui/button";
import type { AiStatusText } from "@/lib/aiStatus";

export type AiDraftActions = {
  /** The draft being written right now, if any. */
  writingId: string | null;
  /** How far that draft is. */
  status: AiStatusText;
  waiting: string[];
  stop: () => void;
  keep: (id: string) => void;
  discard: (id: string) => void;
};

export const AiDraftContext = React.createContext<AiDraftActions | null>(null);

function AiDraftView({ node }: NodeViewProps) {
  const actions = React.useContext(AiDraftContext);
  const id = node.attrs.id as string;
  const writing = actions?.writingId === id;

  return (
    <NodeViewWrapper
      role="group"
      aria-label="AI draft"
      className="ai-draft my-6 rounded-lg bg-indigo-500/8 px-4 pt-1 pb-3 dark:bg-indigo-400/12"
    >
      <NodeViewContent contentEditable={!writing} />
      {/* no actions means view-only: the draft is marked but can't be decided on */}
      {actions && (
        <div
          contentEditable={false}
          className="sticky bottom-3 mt-4 flex w-fit max-w-full items-center gap-1 rounded-full border bg-background p-1 font-sans shadow-md select-none"
        >
          {writing ? (
            <>
              <span className="flex min-w-0 items-center gap-2 px-3">
                <Sparkles className="size-4 shrink-0 animate-pulse text-indigo-500 motion-reduce:animate-none" />
                <AiStatus
                  quiet
                  status={actions.status}
                  waiting={actions.waiting}
                />
              </span>
              <Button
                size="sm"
                variant="outline"
                className="max-md:h-11"
                onClick={actions.stop}
              >
                <Square />
                Stop
              </Button>
            </>
          ) : (
            <>
              <Button
                size="sm"
                className="max-md:h-11"
                onClick={() => actions.keep(id)}
              >
                <Check />
                Keep
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="max-md:h-11"
                onClick={() => actions.discard(id)}
              >
                <Trash2 />
                Discard
              </Button>
            </>
          )}
        </div>
      )}
    </NodeViewWrapper>
  );
}

/** AI text the person hasn't accepted yet. Saved with the doc as its own block. */
export const AiDraft = Node.create({
  name: "aiDraft",
  content: "block+",
  isolating: true,
  selectable: false,
  addAttributes() {
    return { id: { default: null } };
  },
  parseHTML() {
    return [{ tag: "div[data-ai-draft]" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-ai-draft": "" }), 0];
  },
  addNodeView() {
    return ReactNodeViewRenderer(AiDraftView, {
      // Let React handle clicks on the buttons; the text stays ProseMirror's.
      stopEvent: ({ event }) =>
        event.target instanceof HTMLElement && !!event.target.closest("button"),
    });
  },
});
