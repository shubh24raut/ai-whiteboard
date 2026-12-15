"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { cn } from "@/lib/utils";

const VIEWS = [
  { value: "whiteboard", label: "Whiteboard" },
  { value: "doc", label: "Doc" },
] as const;

/** Switches a board between its drawing and its doc (`?view=doc`). */
export function ViewSwitch() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const view = searchParams.get("view") === "doc" ? "doc" : "whiteboard";

  function setView(next: string) {
    if (next === view) return;
    const params = new URLSearchParams(searchParams);
    if (next === "whiteboard") params.delete("view");
    else params.set("view", next);
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  return (
    <div className="mx-auto flex shrink-0 items-center gap-0.5 rounded-lg border bg-muted/50 p-0.5">
      {VIEWS.map((v) => (
        <button
          key={v.value}
          type="button"
          onClick={() => setView(v.value)}
          aria-pressed={view === v.value}
          className={cn(
            "rounded-md px-3 py-1 text-sm font-medium outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50 max-md:h-10 max-md:px-2.5",
            view === v.value
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {v.label}
        </button>
      ))}
    </div>
  );
}
