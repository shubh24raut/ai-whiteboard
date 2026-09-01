"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { UserButton } from "@clerk/nextjs";
import { Check, ChevronLeft, Loader2, Save } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button, buttonVariants } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { toast } from "@/components/ui/toast";
import { ThemeToggle } from "@/components/custom/ThemeToggle";

type BoardView = "whiteboard" | "doc";

const VIEWS: { value: BoardView; label: string }[] = [
  { value: "whiteboard", label: "Whiteboard" },
  { value: "doc", label: "Doc" },
];

export function BoardHeader({
  board,
}: {
  board: { name: string; projectId: string };
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const view: BoardView = searchParams.get("view") === "doc" ? "doc" : "whiteboard";

  const [isSaving, setIsSaving] = React.useState(false);
  const [savedAt, setSavedAt] = React.useState<number | null>(null);

  function setView(next: BoardView) {
    if (next === view) return;
    const params = new URLSearchParams(searchParams);
    if (next === "whiteboard") params.delete("view");
    else params.set("view", next);
    const qs = params.toString();
    router.replace(qs ? `?${qs}` : "?", { scroll: false });
  }

  async function handleSave() {
    if (isSaving) return;
    setIsSaving(true);
    try {
      // TODO: persist the board contents here.
      await new Promise((r) => setTimeout(r, 500));
      setSavedAt(Date.now());
      toast.add({ type: "success", title: "All changes saved" });
    } catch {
      toast.add({ type: "error", title: "Couldn't save", description: "Try again." });
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b bg-background px-3">
      {/* left: back + brand + board name */}
      <div className="flex min-w-0 items-center gap-2">
        <Link
          href="/dashboard"
          aria-label="Back to dashboard"
          className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
        >
          <ChevronLeft className="size-4" />
        </Link>

        <span className="flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-primary/10 ring-1 ring-border">
          <Image src="/logo.svg" alt="Inkline" width={16} height={16} />
        </span>

        <span className="truncate text-sm font-medium">{board.name}</span>
      </div>

      {/* center: view switcher */}
      <div className="mx-auto flex items-center gap-0.5 rounded-lg border bg-muted/50 p-0.5">
        {VIEWS.map((v) => (
          <button
            key={v.value}
            type="button"
            onClick={() => setView(v.value)}
            aria-pressed={view === v.value}
            className={cn(
              "rounded-md px-3 py-1 text-sm font-medium transition-colors",
              view === v.value
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {v.label}
          </button>
        ))}
      </div>

      {/* right: actions */}
      <div className="flex items-center gap-1">
        {savedAt && !isSaving && (
          <span className="mr-1 hidden items-center gap-1 text-xs text-muted-foreground sm:flex">
            <Check className="size-3.5 text-emerald-500" />
            Saved
          </span>
        )}
        <Button
          size="sm"
          onClick={handleSave}
          disabled={isSaving}
          className="gap-2"
        >
          {isSaving ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Save className="size-4" />
          )}
          Save
        </Button>
        <Separator orientation="vertical" className="mx-1 h-5" />
        <ThemeToggle />
        <UserButton />
      </div>
    </header>
  );
}
