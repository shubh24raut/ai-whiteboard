"use client";

import * as React from "react";
import type { JSONContent } from "@tiptap/core";
import { EditorContent, useEditor } from "@tiptap/react";

import "./doc-content.css";
import { checkReadable, docExtensions } from "@/lib/docExtensions";

export function DocReader({
  title,
  content,
}: {
  title: string;
  content: JSONContent | null;
}) {
  const readable = React.useMemo(() => {
    try {
      checkReadable(content);
      return true;
    } catch (err) {
      console.error("Unreadable doc:", err);
      return false;
    }
  }, [content]);

  return (
    <div className="h-full overflow-y-auto">
      <article className="mx-auto w-full max-w-[43rem] px-5 pt-12 pb-32 max-md:pt-6">
        <h1 className="mb-6 font-heading text-[2rem] leading-tight font-bold wrap-anywhere">
          {title || "Untitled document"}
        </h1>
        {!readable ? (
          <p role="alert">Couldn&apos;t show this doc.</p>
        ) : content ? (
          <Body content={content} />
        ) : (
          <p className="text-muted-foreground">Nothing has been written yet.</p>
        )}
      </article>
    </div>
  );
}

function Body({ content }: { content: JSONContent }) {
  const editor = useEditor({
    extensions: docExtensions,
    content,
    editable: false,
    immediatelyRender: true,
    editorProps: { attributes: { class: "doc-content" } },
  });
  return <EditorContent editor={editor} />;
}
