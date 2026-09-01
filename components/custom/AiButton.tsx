"use client";

import { Sparkles } from "lucide-react";

import { cn } from "@/lib/utils";

export function AiButton({
  onClick,
  className,
}: {
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Open AI Helper"
      className={cn(
        "group relative inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold text-white select-none",
        "bg-[linear-gradient(110deg,#4f46e5_0%,#7c3aed_25%,#0ea5e9_50%,#7c3aed_75%,#4f46e5_100%)] bg-[length:200%_100%]",
        "animate-[ai-shimmer_6s_linear_infinite]",
        "shadow-[0_6px_20px_-4px_rgba(124,58,237,0.55)] ring-1 ring-white/25",
        "transition-transform duration-200 hover:scale-105 active:scale-95",
        className,
      )}
    >
      {/* soft glow halo */}
      <span
        aria-hidden
        className="pointer-events-none absolute -inset-1 -z-10 rounded-full bg-[linear-gradient(110deg,#4f46e5,#7c3aed,#0ea5e9)] opacity-50 blur-md transition-opacity duration-200 group-hover:opacity-80"
      />
      <Sparkles className="size-4 transition-transform duration-300 group-hover:rotate-[18deg] group-hover:scale-110" />
      AI
    </button>
  );
}
