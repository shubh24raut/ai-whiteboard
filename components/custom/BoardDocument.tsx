"use client";

import * as React from "react";

export function BoardDocument({ projectId }: { projectId: string }) {
  void projectId; // TODO: load / persist document contents for this board
  const [title, setTitle] = React.useState("");
  const [body, setBody] = React.useState("");

  return (
    <div className="h-full overflow-y-auto bg-muted/20">
      <div className="mx-auto my-8 w-full max-w-3xl rounded-xl border bg-card p-8 shadow-sm sm:p-12">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Untitled document"
          className="w-full bg-transparent text-3xl font-bold tracking-tight outline-none placeholder:text-muted-foreground/50"
        />
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Start writing, or ask an agent to draft something…"
          className="mt-6 min-h-[50vh] w-full resize-none bg-transparent text-sm leading-7 outline-none placeholder:text-muted-foreground/50"
        />
      </div>
    </div>
  );
}
