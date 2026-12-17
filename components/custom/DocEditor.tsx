"use client";

import * as React from "react";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";

import "./doc-content.css";
import { AiButton } from "@/components/custom/AiButton";
import { AiDraftContext } from "@/components/custom/AiDraft";
import { useBoardCanvas } from "@/components/custom/BoardCanvasProvider";
import { ConflictBanner } from "@/components/custom/ConflictBanner";
import { DocAiPanel, type DocAiRequest } from "@/components/custom/DocAiPanel";
import { DocLoading } from "@/components/custom/DocLoading";
import { DocToolbar } from "@/components/custom/DocToolbar";
import { LoadError } from "@/components/custom/LoadError";
import {
  discardDraft,
  insertDraft,
  isDraftEmpty,
  keepDraft,
  updateDraft,
} from "@/lib/aiDraft";
import { getCanvasStore } from "@/lib/canvasStore";
import {
  DOC_AI_ERROR_TEXT,
  DocAiError,
  streamDoc,
  type DocAiErrorCode,
} from "@/lib/docAi";
import { downloadDoc } from "@/lib/downloadDoc";
import { peekPendingDraft, takePendingDraft } from "@/lib/pendingDraft";
import { checkReadable, docExtensions } from "@/lib/docExtensions";
import { DOC_WAITING, docStatus, type AiStatusText } from "@/lib/aiStatus";
import { DOC_TYPES, type DocTypeId } from "@/lib/docPrompts";
import { getDocStore, type DocStore, type LoadedDoc } from "@/lib/docStore";

const MAX_TITLE_LENGTH = 300; // same limit as /api/doc
const PAINT_EVERY_MS = 60;
/** New text is spread out over about this long, so it flows. */
const CATCH_UP_MS = 600;
const STARTING: AiStatusText = { text: "Getting started…" };

export function DocEditor({ projectId }: { projectId: string }) {
  const [store] = React.useState(() => getDocStore(projectId));
  const [attempt, setAttempt] = React.useState(0);
  const [doc, setDoc] = React.useState<LoadedDoc | null>(null);
  const [failed, setFailed] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    store
      .load()
      .then((loaded) => {
        checkReadable(loaded.content);
        if (!cancelled) setDoc(loaded);
      })
      .catch((err) => {
        if (cancelled) return;
        console.error("Failed to load doc:", err);
        setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [store, attempt]);

  function reload() {
    setDoc(null);
    setFailed(false);
    setAttempt((n) => n + 1);
  }

  // No editor until the doc is here: typing over a doc nobody can see would
  // end with autosave replacing it.
  if (failed) return <LoadError what="doc" onRetry={reload} />;
  if (!doc) return <DocLoading />;
  return (
    <LoadedEditor
      projectId={projectId}
      store={store}
      doc={doc}
      onReload={reload}
    />
  );
}

type Run = {
  id: string;
  controller: AbortController;
  paint: (done: boolean) => void;
};

function LoadedEditor({
  projectId,
  store,
  doc,
  onReload,
}: {
  projectId: string;
  store: DocStore;
  doc: LoadedDoc;
  onReload: () => void;
}) {
  const { attachSaver } = useBoardCanvas();
  const [title, setTitle] = React.useState(doc.title);
  const titleRef = React.useRef(doc.title);
  const hasCursor = React.useRef(false);

  const [aiOpen, setAiOpen] = React.useState(false);
  const [initial] = React.useState(() => peekPendingDraft(projectId));
  const [docType, setDocType] = React.useState<DocTypeId>(
    initial?.docType ?? DOC_TYPES[0].id,
  );
  const [writingId, setWritingId] = React.useState<string | null>(null);
  const [aiError, setAiError] = React.useState<DocAiErrorCode | null>(null);
  const [status, setStatus] = React.useState(STARTING);
  const [waiting, setWaiting] = React.useState<string[]>([]);
  const [madeBy, setMadeBy] = React.useState<string | null>(null);
  const [announcement, setAnnouncement] = React.useState("");
  const run = React.useRef<Run | null>(null);
  const failedDraft = React.useRef<string | null>(null);
  const aiButtonArea = React.useRef<HTMLDivElement>(null);

  const editor = useEditor({
    extensions: docExtensions,
    content: doc.content,
    immediatelyRender: true,
    shouldRerenderOnTransaction: false,
    editorProps: {
      attributes: {
        class: "doc-content",
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": "Doc text",
      },
      handleDOMEvents: {
        // Keys pressed on a checklist's checkbox are for it, not the text.
        keydown: (_view, e) => e.target instanceof HTMLInputElement,
      },
    },
    onFocus: () => {
      hasCursor.current = true;
    },
    onUpdate: ({ editor: e }) => {
      store.saver.queue({ title: titleRef.current, content: e.getJSON() });
    },
  });

  const bodyIsBlank = useEditorState({
    editor,
    selector: ({ editor: e }) =>
      e.state.doc.childCount === 1 &&
      e.state.doc.firstChild!.type.name === "paragraph" &&
      e.state.doc.firstChild!.content.size === 0,
  });

  const changeTitle = React.useCallback(
    (value: string) => {
      const next = value.replace(/\s*\n\s*/g, " ").slice(0, MAX_TITLE_LENGTH);
      titleRef.current = next;
      setTitle(next);
      store.saver.queue({ title: next, content: editor.getJSON() });
    },
    [editor, store],
  );

  // The header's Save button and status follow this doc while it's open.
  React.useEffect(() => {
    attachSaver(store.saver);
    return () => {
      attachSaver(null);
      // Leaving mid-draft keeps what has arrived, still marked as a draft.
      const current = run.current;
      if (current) {
        run.current = null;
        current.controller.abort();
        current.paint(true);
        if (isDraftEmpty(editor, current.id)) discardDraft(editor, current.id);
      }
      void store.saver.flush();
    };
  }, [attachSaver, store, editor]);

  React.useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (
        (e.ctrlKey || e.metaKey) &&
        !e.shiftKey &&
        !e.altKey &&
        e.key.toLowerCase() === "s"
      ) {
        e.preventDefault();
        void store.saver.flush();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [store]);

  const stop = React.useCallback(() => run.current?.controller.abort(), []);

  async function generate(request: DocAiRequest) {
    if (run.current) return;
    setAiError(null);

    const controller = new AbortController();
    const id = insertDraft(editor, {
      atCursor: hasCursor.current,
      replaceId: failedDraft.current, // "Try again" replaces the broken draft
    });
    failedDraft.current = null;

    let markdown = "";
    let painted = 0; // how much of it is on the page
    const current: Run = {
      id,
      controller,
      paint: (done) => {
        painted = markdown.length;
        // The draft was undone or deleted: nobody is waiting for the rest.
        if (!updateDraft(editor, id, markdown, done)) controller.abort();
      },
    };
    run.current = current;
    setWritingId(id);
    setMadeBy(null);
    setWaiting(DOC_WAITING[request.docType]);
    setStatus(
      request.useDrawing ? { text: "Reading your whiteboard…" } : STARTING,
    );
    setAnnouncement("AI is writing.");

    // The text arrives in jumps. Letting it flow in is easier to follow.
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const flow = setInterval(() => {
      const behind = markdown.length - painted;
      if (behind <= 0) return;
      const step = Math.ceil((behind * PAINT_EVERY_MS) / CATCH_UP_MS);
      painted += still ? behind : Math.min(Math.max(step, 4), behind);
      const text = markdown.slice(0, painted);
      if (!updateDraft(editor, id, text, false)) controller.abort();
    }, PAINT_EVERY_MS);

    let errorCode: DocAiErrorCode | null = null;
    try {
      // AI reads the stored drawing, so store the latest strokes first.
      if (request.useDrawing) await getCanvasStore(projectId).saver.flush();
      const model = await streamDoc(
        { projectId, ...request },
        (text) => {
          markdown = text;
          const next = docStatus(text);
          if (next) setStatus((s) => (s.text === next.text ? s : next));
        },
        controller.signal,
      );
      setMadeBy(model);
    } catch (err) {
      if (!controller.signal.aborted) {
        errorCode = err instanceof DocAiError ? err.code : "failed";
        if (!(err instanceof DocAiError)) console.error("AI doc failed:", err);
      }
    } finally {
      clearInterval(flow);
    }

    if (run.current !== current) return; // the view was closed meanwhile
    run.current = null;
    current.paint(true);
    const empty = isDraftEmpty(editor, id);
    if (empty) discardDraft(editor, id);
    setWritingId(null);

    if (errorCode) {
      if (!empty) failedDraft.current = id;
      setAnnouncement("");
      setAiError(errorCode);
      setAiOpen(true); // the message lives in the panel
    } else {
      setAnnouncement(
        empty
          ? "AI stopped."
          : "AI has finished. Choose Keep or Discard below the draft.",
      );
    }
  }

  // AI Helper created this board and left a draft to write.
  React.useEffect(() => {
    // Next tick, so StrictMode's trial mount can't start and then abort it.
    const timer = setTimeout(() => {
      const request = takePendingDraft(projectId);
      if (request) void generate(request);
    });
    return () => clearTimeout(timer);
    // `generate` only touches refs, setters and the stable editor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  const draftActions = React.useMemo(
    () => ({
      writingId,
      status,
      waiting,
      stop,
      keep: (id: string) => {
        const newTitle = keepDraft(editor, id, titleRef.current);
        if (newTitle) changeTitle(newTitle);
        setAnnouncement("Draft kept.");
        editor.commands.focus();
      },
      discard: (id: string) => {
        discardDraft(editor, id);
        setAnnouncement("Draft discarded.");
        editor.commands.focus();
      },
    }),
    [writingId, status, waiting, stop, editor, changeTitle],
  );

  function openAi(type?: DocTypeId) {
    if (type) setDocType(type);
    setAiOpen(true);
  }

  function closeAi() {
    setAiOpen(false);
    // The button only exists again after this render.
    requestAnimationFrame(() =>
      aiButtonArea.current?.querySelector("button")?.focus(),
    );
  }

  return (
    <div className="flex h-full flex-col">
      <DocToolbar
        editor={editor}
        onDownload={() => downloadDoc(editor, titleRef.current)}
      />

      <ConflictBanner
        what="doc"
        saver={store.saver}
        busy={!!writingId}
        onReload={onReload}
      />

      {/* The AI button and panel float over the text, never over the toolbar. */}
      <div className="relative flex min-h-0 flex-1 flex-col">
        <div
          className="min-h-0 flex-1 cursor-text overflow-y-auto"
          onClick={(e) => {
            // Clicking the empty space below the text continues the doc.
            if (e.target === e.currentTarget) editor.commands.focus("end");
          }}
        >
          <div className="mx-auto w-full max-w-[43rem] cursor-auto px-5 pt-12 pb-32 max-md:pt-6">
            <textarea
              value={title}
              rows={1}
              maxLength={MAX_TITLE_LENGTH}
              aria-label="Doc title"
              placeholder="Untitled document"
              autoFocus={!doc.title && bodyIsBlank}
              onChange={(e) => changeTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing) return;
                if (e.key === "Enter") {
                  e.preventDefault();
                  // commands.focus() waits a frame, which would leave the next
                  // typed letter in the title.
                  editor.commands.setTextSelection(0);
                  editor.view.focus();
                }
              }}
              className="mb-6 field-sizing-content w-full resize-none bg-transparent font-heading text-[2rem] leading-tight font-bold outline-none placeholder:text-muted-foreground"
            />

            <AiDraftContext.Provider value={draftActions}>
              <EditorContent editor={editor} />
            </AiDraftContext.Provider>

            {!title && bodyIsBlank && (
              <div className="text-muted-foreground">
                <p>or draft with AI:</p>
                <ul className="mt-2 flex flex-col items-start">
                  {DOC_TYPES.map((type) => (
                    <li key={type.id}>
                      <button
                        type="button"
                        onClick={() => openAi(type.id)}
                        className="min-h-9 rounded-sm text-foreground underline decoration-border underline-offset-4 outline-none hover:decoration-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 max-md:min-h-11"
                      >
                        {type.name}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>

        <div ref={aiButtonArea}>
          {!aiOpen && (
            <AiButton
              onClick={() => openAi()}
              className="absolute right-4 bottom-4 z-20 max-md:h-11"
            />
          )}
        </div>

        <DocAiPanel
          open={aiOpen}
          onClose={closeAi}
          docType={docType}
          onDocTypeChange={setDocType}
          hasDrawing={doc.hasDrawing}
          writing={writingId ? status : null}
          waiting={waiting}
          madeBy={madeBy}
          error={aiError && DOC_AI_ERROR_TEXT[aiError]}
          onGenerate={(request) => void generate(request)}
          onStop={stop}
          initial={initial}
        />
      </div>

      <div role="status" className="sr-only">
        {announcement}
      </div>
    </div>
  );
}
