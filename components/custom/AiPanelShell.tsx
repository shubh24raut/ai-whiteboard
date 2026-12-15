import * as React from "react";
import { Sparkles, X } from "lucide-react";

/** The floating AI panel's frame, shared by the whiteboard and the doc. */
export function AiPanelShell({
  subtitle,
  onClose,
  children,
}: {
  subtitle: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <aside
      aria-label="AI Helper"
      className="absolute right-4 top-4 z-30 flex max-h-[calc(100%-2rem)] w-92 max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border bg-background shadow-2xl animate-in slide-in-from-right-4 fade-in duration-200"
    >
      <div className="relative flex items-start gap-3 p-4">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-linear-to-br from-indigo-500 to-violet-600 text-white shadow-sm">
          <Sparkles className="size-5" />
        </span>
        <div className="min-w-0 pr-6">
          <h3 className="font-semibold">AI Helper</h3>
          <p className="text-xs text-muted-foreground">{subtitle}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close AI Helper"
          className="absolute right-3 top-3 grid size-7 place-items-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 max-md:right-1 max-md:top-1 max-md:size-11"
        >
          <X className="size-4" />
        </button>
      </div>

      {children}

      <div className="flex items-center justify-between border-t px-4 py-2.5 text-xs text-muted-foreground">
        <span>AI generated content can be edited afterwards</span>
        <span className="flex items-center gap-1">
          <Sparkles className="size-3" />
          AI
        </span>
      </div>
    </aside>
  );
}
